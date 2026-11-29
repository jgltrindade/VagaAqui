using System.Globalization;
using Microsoft.EntityFrameworkCore;
using VagaAqui.Application.Common;
using VagaAqui.Application.Common.Exceptions;
using VagaAqui.Application.Files;
using VagaAqui.Application.Interfaces;
using VagaAqui.Domain.Entities;

namespace VagaAqui.Application.Candidates;

public interface ICandidateService
{
    Task<CandidateProfileResponse> GetMyProfileAsync(CancellationToken cancellationToken);
    Task<CandidateProfileResponse> UpdateMyProfileAsync(UpdateCandidateProfileRequest request, CancellationToken cancellationToken);
    Task<ResumeInfo> UploadResumeAsync(UploadedFile file, CancellationToken cancellationToken);
    Task<StoredFile> DownloadMyResumeAsync(CancellationToken cancellationToken);
    Task RemoveMyResumeAsync(CancellationToken cancellationToken);
}

public sealed class CandidateService(
    IAppDbContext db,
    ICurrentUser currentUser,
    IFileStorage fileStorage,
    TimeProvider timeProvider) : ICandidateService
{
    private static readonly FileKind[] ResumeKinds = [FileValidation.Pdf];

    public async Task<CandidateProfileResponse> GetMyProfileAsync(CancellationToken cancellationToken)
    {
        var candidateId = await db.CandidateIdAsync(currentUser, cancellationToken);
        return await LoadAsync(candidateId, cancellationToken);
    }

    public async Task<CandidateProfileResponse> UpdateMyProfileAsync(UpdateCandidateProfileRequest request, CancellationToken cancellationToken)
    {
        var candidateId = await db.CandidateIdAsync(currentUser, cancellationToken);
        ValidateDates(request);

        var candidate = await db.Candidates
            .Include(c => c.Experiences)
            .Include(c => c.Educations)
            .Include(c => c.Skills)
            .SingleAsync(c => c.Id == candidateId, cancellationToken);

        candidate.FullName = Input.Required(request.FullName);
        candidate.Phone = Input.Digits(request.Phone);
        candidate.City = Input.Clean(request.City);
        candidate.State = Input.Clean(request.State)?.ToUpperInvariant();
        candidate.ProfessionalSummary = Input.Clean(request.ProfessionalSummary);

        candidate.Experiences.Clear();
        foreach (var e in request.Experiences)
        {
            candidate.Experiences.Add(new Experience
            {
                CompanyName = Input.Required(e.CompanyName),
                Position = Input.Required(e.Position),
                StartDate = e.StartDate!.Value,
                EndDate = e.EndDate,
                Description = Input.Clean(e.Description),
            });
        }

        candidate.Educations.Clear();
        foreach (var e in request.Educations)
        {
            candidate.Educations.Add(new Education
            {
                Institution = Input.Required(e.Institution),
                Course = Input.Required(e.Course),
                Level = e.Level!.Value,
                StartDate = e.StartDate!.Value,
                EndDate = e.EndDate,
            });
        }

        candidate.Skills.Clear();
        foreach (var skill in await ResolveSkillsAsync(request.Skills, cancellationToken))
        {
            candidate.Skills.Add(new CandidateSkill { Skill = skill });
        }

        await db.SaveChangesAsync(cancellationToken);
        return await LoadAsync(candidateId, cancellationToken);
    }

    public async Task<ResumeInfo> UploadResumeAsync(UploadedFile file, CancellationToken cancellationToken)
    {
        var candidateId = await db.CandidateIdAsync(currentUser, cancellationToken);
        var (kind, content) = await FileValidation.ReadAndValidateAsync(
            file, FileValidation.MaxResumeBytes, ResumeKinds, "file", cancellationToken);

        await using (content)
        {
            var storedName = await fileStorage.SaveAsync(FileCategory.Resume, content, kind.Extension, cancellationToken);
            var previous = await db.Resumes.Where(r => r.CandidateId == candidateId && r.IsCurrent).ToListAsync(cancellationToken);
            foreach (var old in previous)
            {
                old.IsCurrent = false;
            }

            var resume = new Resume
            {
                CandidateId = candidateId,
                OriginalFileName = FileValidation.SanitizeFileName(file.FileName, "curriculo.pdf"),
                StoredFileName = storedName,
                SizeBytes = content.Length,
                IsCurrent = true,
                UploadedAt = timeProvider.GetUtcNow().UtcDateTime,
            };
            db.Resumes.Add(resume);
            await db.SaveChangesAsync(cancellationToken);

            await DeleteUnreferencedAsync(previous, cancellationToken);
            return new ResumeInfo(resume.Id, resume.OriginalFileName, resume.SizeBytes, resume.UploadedAt);
        }
    }

    public async Task<StoredFile> DownloadMyResumeAsync(CancellationToken cancellationToken)
    {
        var candidateId = await db.CandidateIdAsync(currentUser, cancellationToken);
        var resume = await db.Resumes.AsNoTracking().SingleOrDefaultAsync(r => r.CandidateId == candidateId && r.IsCurrent, cancellationToken)
                     ?? throw new NotFoundException("Você ainda não enviou um currículo.");

        var stream = await fileStorage.OpenReadAsync(FileCategory.Resume, resume.StoredFileName, cancellationToken)
                     ?? throw new NotFoundException("Arquivo do currículo não encontrado.");
        return new StoredFile(stream, FileValidation.Pdf.ContentType, resume.OriginalFileName);
    }

    public async Task RemoveMyResumeAsync(CancellationToken cancellationToken)
    {
        var candidateId = await db.CandidateIdAsync(currentUser, cancellationToken);
        var current = await db.Resumes.Where(r => r.CandidateId == candidateId && r.IsCurrent).ToListAsync(cancellationToken);
        if (current.Count == 0)
        {
            return;
        }

        foreach (var resume in current)
        {
            resume.IsCurrent = false;
        }

        await db.SaveChangesAsync(cancellationToken);
        await DeleteUnreferencedAsync(current, cancellationToken);
    }

    /// <summary>
    /// Remove arquivos e registros de currículos antigos que não estão vinculados a candidaturas.
    /// Os vinculados são mantidos: a empresa continua vendo o currículo enviado na candidatura.
    /// </summary>
    private async Task DeleteUnreferencedAsync(IEnumerable<Resume> resumes, CancellationToken cancellationToken)
    {
        foreach (var resume in resumes)
        {
            if (await db.Applications.AnyAsync(a => a.ResumeId == resume.Id, cancellationToken))
            {
                continue;
            }

            db.Resumes.Remove(resume);
            await db.SaveChangesAsync(cancellationToken);
            await fileStorage.DeleteAsync(FileCategory.Resume, resume.StoredFileName, cancellationToken);
        }
    }

    private async Task<List<Skill>> ResolveSkillsAsync(IEnumerable<string> names, CancellationToken cancellationToken)
    {
        var requested = names
            .Select(n => n?.Trim())
            .Where(n => !string.IsNullOrEmpty(n))
            .Select(n => n!.Length > 60 ? n[..60] : n)
            .GroupBy(Normalize)
            .Select(g => (Normalized: g.Key, Display: g.First()))
            .ToList();

        var normalized = requested.Select(r => r.Normalized).ToList();
        var existing = await db.Skills.Where(s => normalized.Contains(s.NormalizedName)).ToListAsync(cancellationToken);

        var result = new List<Skill>();
        foreach (var (key, display) in requested)
        {
            var skill = existing.FirstOrDefault(s => s.NormalizedName == key);
            if (skill is null)
            {
                skill = new Skill { Name = display, NormalizedName = key };
                db.Skills.Add(skill);
            }

            result.Add(skill);
        }

        return result;
    }

    private void ValidateDates(UpdateCandidateProfileRequest request)
    {
        var today = BrazilTime.Today(timeProvider);
        var errors = new Dictionary<string, string[]>();

        for (var i = 0; i < request.Experiences.Count; i++)
        {
            var e = request.Experiences[i];
            if (e.StartDate > today)
            {
                errors[$"Experiences[{i}].StartDate"] = ["A data de início não pode estar no futuro."];
            }
            else if (e.EndDate is not null && e.EndDate < e.StartDate)
            {
                errors[$"Experiences[{i}].EndDate"] = ["A data de término deve ser posterior ao início."];
            }
        }

        for (var i = 0; i < request.Educations.Count; i++)
        {
            var e = request.Educations[i];
            if (e.EndDate is not null && e.EndDate < e.StartDate)
            {
                errors[$"Educations[{i}].EndDate"] = ["A data de conclusão deve ser posterior ao início."];
            }
        }

        if (errors.Count > 0)
        {
            throw new ValidationException(errors);
        }
    }

    private static string Normalize(string name) =>
        string.Join(' ', name.Trim().ToLower(CultureInfo.GetCultureInfo("pt-BR")).Split(' ', StringSplitOptions.RemoveEmptyEntries));

    private async Task<CandidateProfileResponse> LoadAsync(int candidateId, CancellationToken cancellationToken)
    {
        // Consultas separadas por coleção: evitam o produto cartesiano de vários Include em uma única consulta.
        var candidate = await db.Candidates.AsNoTracking().Include(c => c.User).SingleAsync(c => c.Id == candidateId, cancellationToken);
        candidate.Experiences = await db.Experiences.AsNoTracking().Where(e => e.CandidateId == candidateId).ToListAsync(cancellationToken);
        candidate.Educations = await db.Educations.AsNoTracking().Where(e => e.CandidateId == candidateId).ToListAsync(cancellationToken);
        candidate.Skills = await db.CandidateSkills.AsNoTracking().Include(cs => cs.Skill)
            .Where(cs => cs.CandidateId == candidateId).ToListAsync(cancellationToken);

        var resume = await db.Resumes
            .AsNoTracking()
            .Where(r => r.CandidateId == candidateId && r.IsCurrent)
            .Select(r => new ResumeInfo(r.Id, r.OriginalFileName, r.SizeBytes, r.UploadedAt))
            .SingleOrDefaultAsync(cancellationToken);

        return new CandidateProfileResponse(
            candidate.Id,
            candidate.FullName,
            candidate.User.Email,
            candidate.Phone,
            candidate.City,
            candidate.State,
            candidate.ProfessionalSummary,
            candidate.Experiences
                .OrderByDescending(e => e.EndDate is null).ThenByDescending(e => e.StartDate)
                .Select(e => new ExperienceDto
                {
                    CompanyName = e.CompanyName, Position = e.Position, StartDate = e.StartDate, EndDate = e.EndDate, Description = e.Description,
                })
                .ToList(),
            candidate.Educations
                .OrderByDescending(e => e.StartDate)
                .Select(e => new EducationDto
                {
                    Institution = e.Institution, Course = e.Course, Level = e.Level, StartDate = e.StartDate, EndDate = e.EndDate,
                })
                .ToList(),
            candidate.Skills.Select(s => s.Skill.Name).Order(StringComparer.Create(CultureInfo.GetCultureInfo("pt-BR"), true)).ToList(),
            resume);
    }
}
