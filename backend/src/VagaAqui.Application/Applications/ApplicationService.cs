using Microsoft.EntityFrameworkCore;
using VagaAqui.Application.Candidates;
using VagaAqui.Application.Common;
using VagaAqui.Application.Common.Exceptions;
using VagaAqui.Application.Files;
using VagaAqui.Application.Interfaces;
using VagaAqui.Domain.Entities;
using VagaAqui.Domain.Enums;
using VagaAqui.Domain.Exceptions;

namespace VagaAqui.Application.Applications;

public interface IApplicationService
{
    Task<MyApplicationResponse> ApplyAsync(int jobId, ApplyRequest request, CancellationToken cancellationToken);
    Task<IReadOnlyList<MyApplicationResponse>> ListMineAsync(CancellationToken cancellationToken);
    Task CancelAsync(int applicationId, CancellationToken cancellationToken);
    Task<JobApplicantsResponse> ListForJobAsync(int jobId, ApplicationStatus? status, CancellationToken cancellationToken);
    Task<ApplicationDetailsResponse> GetForCompanyAsync(int applicationId, CancellationToken cancellationToken);
    Task<ApplicationDetailsResponse> ChangeStatusAsync(int applicationId, ChangeApplicationStatusRequest request, CancellationToken cancellationToken);
    Task<StoredFile> DownloadResumeAsync(int applicationId, CancellationToken cancellationToken);
}

/// <summary>
/// Candidaturas. O candidato só vê e cancela as próprias (RN07); a empresa só vê e avança
/// as candidaturas das próprias vagas (RN06). Vagas encerradas ou expiradas não recebem
/// candidaturas (RN05) e não há candidatura duplicada (RN08).
/// </summary>
public sealed class ApplicationService(
    IAppDbContext db,
    ICurrentUser currentUser,
    IFileStorage fileStorage,
    TimeProvider timeProvider) : IApplicationService
{
    private DateTime UtcNow => timeProvider.GetUtcNow().UtcDateTime;
    private DateOnly Today => BrazilTime.Today(timeProvider);

    public async Task<MyApplicationResponse> ApplyAsync(int jobId, ApplyRequest request, CancellationToken cancellationToken)
    {
        var candidateId = await db.CandidateIdAsync(currentUser, cancellationToken);
        var job = await db.Jobs.AsNoTracking().SingleOrDefaultAsync(j => j.Id == jobId, cancellationToken);

        // Rascunhos e pausadas não são públicas: para o candidato, a vaga não existe.
        if (job is null || job.Status is JobStatus.Draft or JobStatus.Paused)
        {
            throw new NotFoundException("Vaga não encontrada ou não está mais disponível.");
        }

        if (job.Status == JobStatus.Closed || job.IsExpired(Today))
        {
            throw new DomainException("Esta vaga não está mais recebendo candidaturas.");
        }

        if (await db.Applications.AnyAsync(a => a.JobId == jobId && a.CandidateId == candidateId, cancellationToken))
        {
            throw new ConflictException("Você já se candidatou a esta vaga. Acompanhe o andamento em \"Minhas candidaturas\".");
        }

        var resumeId = await db.Resumes
            .Where(r => r.CandidateId == candidateId && r.IsCurrent)
            .Select(r => (int?)r.Id)
            .SingleOrDefaultAsync(cancellationToken);

        var application = new JobApplication
        {
            CandidateId = candidateId,
            JobId = jobId,
            ResumeId = resumeId,
            Message = Input.Clean(request.Message),
            Status = ApplicationStatus.Submitted,
            AppliedAt = UtcNow,
            StatusUpdatedAt = UtcNow,
        };
        db.Applications.Add(application);

        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            // Duas requisições simultâneas: o índice único (candidato, vaga) garante a regra.
            throw new ConflictException("Você já se candidatou a esta vaga.");
        }

        return await ProjectMine(Mine(candidateId).Where(a => a.Id == application.Id)).SingleAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<MyApplicationResponse>> ListMineAsync(CancellationToken cancellationToken)
    {
        var candidateId = await db.CandidateIdAsync(currentUser, cancellationToken);
        return await ProjectMine(Mine(candidateId).OrderByDescending(a => a.AppliedAt)).ToListAsync(cancellationToken);
    }

    public async Task CancelAsync(int applicationId, CancellationToken cancellationToken)
    {
        var candidateId = await db.CandidateIdAsync(currentUser, cancellationToken);
        var application = await db.Applications.SingleOrDefaultAsync(a => a.Id == applicationId && a.CandidateId == candidateId, cancellationToken)
                          ?? throw new NotFoundException("Candidatura não encontrada.");

        application.Cancel(UtcNow);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task<JobApplicantsResponse> ListForJobAsync(int jobId, ApplicationStatus? status, CancellationToken cancellationToken)
    {
        var companyId = await db.CompanyIdAsync(currentUser, cancellationToken);
        var job = await db.Jobs.AsNoTracking()
                      .Where(j => j.Id == jobId && j.CompanyId == companyId)
                      .Select(j => new { j.Id, j.Title, j.Status })
                      .SingleOrDefaultAsync(cancellationToken)
                  ?? throw new NotFoundException("Vaga não encontrada.");

        var query = db.Applications.AsNoTracking().Where(a => a.JobId == jobId);
        if (status is not null)
        {
            query = query.Where(a => a.Status == status);
        }

        var rows = await query
            .OrderBy(a => a.Status == ApplicationStatus.Cancelled)
            .ThenByDescending(a => a.AppliedAt)
            .Select(a => new
            {
                a.Id, a.Status, a.AppliedAt, a.StatusUpdatedAt,
                HasResume = a.ResumeId != null,
                a.Candidate.FullName, a.Candidate.City, a.Candidate.State, a.Candidate.ProfessionalSummary,
                a.CandidateId,
            })
            .ToListAsync(cancellationToken);

        var candidateIds = rows.Select(r => r.CandidateId).Distinct().ToList();
        var skills = (await db.CandidateSkills.AsNoTracking()
                .Where(cs => candidateIds.Contains(cs.CandidateId))
                .Select(cs => new { cs.CandidateId, cs.Skill.Name })
                .ToListAsync(cancellationToken))
            .GroupBy(s => s.CandidateId)
            .ToDictionary(g => g.Key, g => (IReadOnlyList<string>)g.Select(s => s.Name).Order().ToList());

        var applicants = rows.Select(r => new JobApplicantResponse(
            r.Id, r.Status, r.AppliedAt, r.StatusUpdatedAt, r.HasResume, r.FullName, r.City, r.State, r.ProfessionalSummary,
            skills.GetValueOrDefault(r.CandidateId, []))).ToList();

        return new JobApplicantsResponse(job.Id, job.Title, job.Status, applicants);
    }

    public async Task<ApplicationDetailsResponse> GetForCompanyAsync(int applicationId, CancellationToken cancellationToken)
    {
        var companyId = await db.CompanyIdAsync(currentUser, cancellationToken);
        return await LoadDetailsAsync(applicationId, companyId, cancellationToken);
    }

    public async Task<ApplicationDetailsResponse> ChangeStatusAsync(
        int applicationId, ChangeApplicationStatusRequest request, CancellationToken cancellationToken)
    {
        var companyId = await db.CompanyIdAsync(currentUser, cancellationToken);
        var application = await db.Applications
                              .SingleOrDefaultAsync(a => a.Id == applicationId && a.Job.CompanyId == companyId, cancellationToken)
                          ?? throw new NotFoundException("Candidatura não encontrada.");

        application.ChangeStatusByCompany(request.Status!.Value, UtcNow);
        await db.SaveChangesAsync(cancellationToken);
        return await LoadDetailsAsync(applicationId, companyId, cancellationToken);
    }

    /// <summary>
    /// Currículo enviado na candidatura. Acesso restrito à empresa dona da vaga e ao próprio candidato;
    /// para qualquer outro usuário a candidatura "não existe" (404).
    /// </summary>
    public async Task<StoredFile> DownloadResumeAsync(int applicationId, CancellationToken cancellationToken)
    {
        var userId = currentUser.RequireUserId();
        var resume = await db.Applications.AsNoTracking()
            .Where(a => a.Id == applicationId && (a.Job.Company.UserId == userId || a.Candidate.UserId == userId))
            .Select(a => a.Resume)
            .SingleOrDefaultAsync(cancellationToken);

        if (resume is null)
        {
            throw new NotFoundException("Currículo não encontrado para esta candidatura.");
        }

        var stream = await fileStorage.OpenReadAsync(FileCategory.Resume, resume.StoredFileName, cancellationToken)
                     ?? throw new NotFoundException("Arquivo do currículo não encontrado.");
        return new StoredFile(stream, FileValidation.Pdf.ContentType, resume.OriginalFileName);
    }

    private IQueryable<JobApplication> Mine(int candidateId) =>
        db.Applications.AsNoTracking().Where(a => a.CandidateId == candidateId);

    /// <summary>Projeção final: filtros e ordenação devem ser aplicados antes (o provider não traduz filtros sobre o record).</summary>
    private IQueryable<MyApplicationResponse> ProjectMine(IQueryable<JobApplication> query)
    {
        var today = Today;
        return query
            .Select(a => new MyApplicationResponse(
                a.Id, a.Status, a.AppliedAt, a.StatusUpdatedAt, a.Message, a.ResumeId != null,
                a.JobId, a.Job.Title, a.Job.Status, a.Job.ApplicationDeadline < today, a.Job.Company.TradeName,
                a.Job.Establishment.Neighborhood, a.Job.Establishment.City, a.Job.Establishment.State));
    }

    private async Task<ApplicationDetailsResponse> LoadDetailsAsync(int applicationId, int companyId, CancellationToken cancellationToken)
    {
        var a = await db.Applications.AsNoTracking()
                    .Where(x => x.Id == applicationId && x.Job.CompanyId == companyId)
                    .Select(x => new
                    {
                        x.Id, x.Status, x.AppliedAt, x.StatusUpdatedAt, x.Message, x.ResumeId,
                        ResumeFileName = x.Resume != null ? x.Resume.OriginalFileName : null,
                        x.JobId, JobTitle = x.Job.Title, x.CandidateId,
                        x.Candidate.FullName, x.Candidate.User.Email, x.Candidate.Phone, x.Candidate.City, x.Candidate.State,
                        x.Candidate.ProfessionalSummary,
                    })
                    .SingleOrDefaultAsync(cancellationToken)
                ?? throw new NotFoundException("Candidatura não encontrada.");

        var experiences = await db.Experiences.AsNoTracking()
            .Where(e => e.CandidateId == a.CandidateId)
            .OrderByDescending(e => e.EndDate == null).ThenByDescending(e => e.StartDate)
            .Select(e => new ExperienceDto { CompanyName = e.CompanyName, Position = e.Position, StartDate = e.StartDate, EndDate = e.EndDate, Description = e.Description })
            .ToListAsync(cancellationToken);
        var educations = await db.Educations.AsNoTracking()
            .Where(e => e.CandidateId == a.CandidateId)
            .OrderByDescending(e => e.StartDate)
            .Select(e => new EducationDto { Institution = e.Institution, Course = e.Course, Level = e.Level, StartDate = e.StartDate, EndDate = e.EndDate })
            .ToListAsync(cancellationToken);
        var skills = await db.CandidateSkills.AsNoTracking()
            .Where(cs => cs.CandidateId == a.CandidateId)
            .Select(cs => cs.Skill.Name)
            .OrderBy(n => n)
            .ToListAsync(cancellationToken);

        return new ApplicationDetailsResponse(
            a.Id, a.Status, a.AppliedAt, a.StatusUpdatedAt, a.Message, a.ResumeId != null, a.ResumeFileName,
            a.JobId, a.JobTitle, JobApplication.CompanyTransitionsFrom(a.Status),
            new ApplicantProfile(a.FullName, a.Email, a.Phone, a.City, a.State, a.ProfessionalSummary, experiences, educations, skills));
    }
}
