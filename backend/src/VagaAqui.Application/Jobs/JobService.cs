using Microsoft.EntityFrameworkCore;
using VagaAqui.Application.Common;
using VagaAqui.Application.Common.Exceptions;
using VagaAqui.Application.Interfaces;
using VagaAqui.Domain.Entities;
using VagaAqui.Domain.Enums;

namespace VagaAqui.Application.Jobs;

public interface IJobService
{
    Task<JobDetailsResponse> GetAsync(int id, CancellationToken cancellationToken);
    Task<PagedResult<CompanyJobListItem>> ListMineAsync(CompanyJobsQuery query, CancellationToken cancellationToken);
    Task<JobDetailsResponse> CreateAsync(JobRequest request, CancellationToken cancellationToken);
    Task<JobDetailsResponse> UpdateAsync(int id, JobRequest request, CancellationToken cancellationToken);
    Task<JobDetailsResponse> ChangeStatusAsync(int id, ChangeJobStatusRequest request, CancellationToken cancellationToken);
    Task DeleteAsync(int id, CancellationToken cancellationToken);
    Task<IReadOnlyList<CategoryResponse>> ListCategoriesAsync(CancellationToken cancellationToken);
}

/// <summary>Gestão de vagas. Toda vaga pertence a uma empresa e a um estabelecimento dela (RN02, RN06, RN12).</summary>
public sealed class JobService(IAppDbContext db, ICurrentUser currentUser, TimeProvider timeProvider) : IJobService
{
    private DateOnly Today => BrazilTime.Today(timeProvider);

    /// <summary>
    /// Público: somente vagas publicadas e no prazo (RN04). A empresa dona também vê suas vagas
    /// em qualquer status (para pré-visualização e gestão).
    /// </summary>
    public async Task<JobDetailsResponse> GetAsync(int id, CancellationToken cancellationToken)
    {
        var today = Today;
        var ownerCompanyId = currentUser.Role == UserRole.Company ? await db.CompanyIdAsync(currentUser, cancellationToken) : (int?)null;

        var job = await ProjectDetails(db.Jobs.Where(j => j.Id == id), today).SingleOrDefaultAsync(cancellationToken);
        var candidateId = currentUser.Role == UserRole.Candidate ? await db.CandidateIdAsync(currentUser, cancellationToken) : (int?)null;
        var applied = candidateId is null
            ? null
            : await db.Applications.AsNoTracking()
                .Where(a => a.JobId == id && a.CandidateId == candidateId)
                .Select(a => new { a.Id, a.Status })
                .SingleOrDefaultAsync(cancellationToken);

        // Quem já se candidatou continua vendo a vaga mesmo após o encerramento (para acompanhar o processo).
        var visible = job is not null
                      && (job.Company.Id == ownerCompanyId || applied is not null || (job.Status == JobStatus.Published && !job.IsExpired));
        if (!visible)
        {
            throw new NotFoundException("Vaga não encontrada ou não está mais disponível.");
        }

        if (candidateId is null)
        {
            return job!;
        }

        var isFavorite = await db.Favorites.AnyAsync(f => f.JobId == id && f.CandidateId == candidateId, cancellationToken);
        return job! with { Viewer = new JobViewerContext(isFavorite, applied?.Id, applied?.Status) };
    }

    public async Task<PagedResult<CompanyJobListItem>> ListMineAsync(CompanyJobsQuery query, CancellationToken cancellationToken)
    {
        var companyId = await db.CompanyIdAsync(currentUser, cancellationToken);
        var today = Today;
        var page = new PageRequest { Page = query.Page, PageSize = query.PageSize };

        var jobs = db.Jobs.AsNoTracking().Where(j => j.CompanyId == companyId);
        if (query.Status is not null)
        {
            jobs = jobs.Where(j => j.Status == query.Status);
        }

        var total = await jobs.CountAsync(cancellationToken);
        var items = await jobs
            .OrderByDescending(j => j.UpdatedAt)
            .ThenByDescending(j => j.Id)
            .Skip(page.Skip)
            .Take(page.PageSize)
            .Select(j => new CompanyJobListItem(
                j.Id,
                j.Title,
                j.Status,
                j.ApplicationDeadline < today,
                j.ApplicationDeadline,
                j.PublishedAt,
                j.UpdatedAt,
                j.Category.Name,
                j.EstablishmentId,
                j.Establishment.Name,
                j.Establishment.City,
                j.Applications.Count(),
                j.Applications.Count(a => a.Status == ApplicationStatus.Submitted || a.Status == ApplicationStatus.UnderReview)))
            .ToListAsync(cancellationToken);

        return new PagedResult<CompanyJobListItem>(items, total, page.Page, page.PageSize);
    }

    public async Task<JobDetailsResponse> CreateAsync(JobRequest request, CancellationToken cancellationToken)
    {
        var companyId = await db.CompanyIdAsync(currentUser, cancellationToken);
        var job = new Job { CompanyId = companyId, Status = JobStatus.Draft };
        await ApplyAsync(job, request, companyId, cancellationToken);

        db.Jobs.Add(job);
        await db.SaveChangesAsync(cancellationToken);
        return await LoadAsync(job.Id, cancellationToken);
    }

    public async Task<JobDetailsResponse> UpdateAsync(int id, JobRequest request, CancellationToken cancellationToken)
    {
        var companyId = await db.CompanyIdAsync(currentUser, cancellationToken);
        var job = await FindOwnedAsync(id, companyId, cancellationToken);
        if (!job.CanBeEdited)
        {
            throw new Domain.Exceptions.DomainException("Vagas encerradas não podem ser editadas.");
        }

        await ApplyAsync(job, request, companyId, cancellationToken);

        // Uma vaga publicada continua sujeita às regras de publicação após a edição.
        if (job.Status == JobStatus.Published)
        {
            job.EnsureCanBePublished(Today);
        }

        await db.SaveChangesAsync(cancellationToken);
        return await LoadAsync(id, cancellationToken);
    }

    public async Task<JobDetailsResponse> ChangeStatusAsync(int id, ChangeJobStatusRequest request, CancellationToken cancellationToken)
    {
        var companyId = await db.CompanyIdAsync(currentUser, cancellationToken);
        var job = await FindOwnedAsync(id, companyId, cancellationToken);

        job.ChangeStatus(request.Status!.Value, Today, timeProvider.GetUtcNow().UtcDateTime);
        await db.SaveChangesAsync(cancellationToken);
        return await LoadAsync(id, cancellationToken);
    }

    public async Task DeleteAsync(int id, CancellationToken cancellationToken)
    {
        var companyId = await db.CompanyIdAsync(currentUser, cancellationToken);
        var job = await FindOwnedAsync(id, companyId, cancellationToken);

        if (await db.Applications.AnyAsync(a => a.JobId == id, cancellationToken))
        {
            throw new ConflictException(
                "Esta vaga já recebeu candidaturas e não pode ser excluída. Encerre a vaga para preservar o histórico.");
        }

        db.Jobs.Remove(job);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<CategoryResponse>> ListCategoriesAsync(CancellationToken cancellationToken) =>
        await db.Categories
            .AsNoTracking()
            .OrderBy(c => c.Name)
            .Select(c => new CategoryResponse(c.Id, c.Name, c.Slug, c.Icon))
            .ToListAsync(cancellationToken);

    private async Task ApplyAsync(Job job, JobRequest request, int companyId, CancellationToken cancellationToken)
    {
        var establishment = await db.Establishments
                                .SingleOrDefaultAsync(e => e.Id == request.EstablishmentId && e.CompanyId == companyId, cancellationToken)
                            ?? throw new ValidationException(nameof(request.EstablishmentId), "Selecione um estabelecimento da sua empresa.");

        if (!await db.Categories.AnyAsync(c => c.Id == request.CategoryId, cancellationToken))
        {
            throw new ValidationException(nameof(request.CategoryId), "Categoria inválida.");
        }

        job.Title = Input.Required(request.Title);
        job.Description = Input.Required(request.Description);
        job.Responsibilities = Input.Required(request.Responsibilities);
        job.Requirements = Input.Required(request.Requirements);
        job.DesirableRequirements = Input.Clean(request.DesirableRequirements);
        job.SalaryMin = request.SalaryMin;
        job.SalaryMax = request.SalaryMax;
        job.ContractType = request.ContractType!.Value;
        job.WorkSchedule = Input.Required(request.WorkSchedule);
        job.Benefits = Input.Clean(request.Benefits);
        job.ExperienceLevel = request.ExperienceLevel!.Value;
        job.CategoryId = request.CategoryId!.Value;
        job.EstablishmentId = establishment.Id;
        job.Establishment = establishment;
        job.ApplicationDeadline = request.ApplicationDeadline!.Value;

        job.EnsureValidSalaryRange();
        if (job.Status == JobStatus.Draft && job.ApplicationDeadline < Today)
        {
            throw new ValidationException(nameof(request.ApplicationDeadline), "A data limite não pode estar no passado.");
        }
    }

    private async Task<Job> FindOwnedAsync(int id, int companyId, CancellationToken cancellationToken) =>
        await db.Jobs.Include(j => j.Establishment).SingleOrDefaultAsync(j => j.Id == id && j.CompanyId == companyId, cancellationToken)
        ?? throw new NotFoundException("Vaga não encontrada.");

    private async Task<JobDetailsResponse> LoadAsync(int id, CancellationToken cancellationToken) =>
        await ProjectDetails(db.Jobs.Where(j => j.Id == id), Today).SingleAsync(cancellationToken);

    private static IQueryable<JobDetailsResponse> ProjectDetails(IQueryable<Job> query, DateOnly today) =>
        query.AsNoTracking().Select(j => new JobDetailsResponse(
            j.Id,
            j.Title,
            j.Description,
            j.Responsibilities,
            j.Requirements,
            j.DesirableRequirements,
            j.SalaryMin,
            j.SalaryMax,
            j.ContractType,
            j.WorkSchedule,
            j.Benefits,
            j.ExperienceLevel,
            j.Status,
            j.PublishedAt,
            j.ApplicationDeadline,
            j.ApplicationDeadline < today,
            j.UpdatedAt,
            new CategoryResponse(j.Category.Id, j.Category.Name, j.Category.Slug, j.Category.Icon),
            new JobCompanyInfo(j.Company.Id, j.Company.TradeName, j.Company.Description, j.Company.Website, j.Company.LogoFileName != null),
            new JobEstablishmentInfo(
                j.Establishment.Id, j.Establishment.Name, j.Establishment.Street, j.Establishment.Number,
                j.Establishment.Complement, j.Establishment.Neighborhood, j.Establishment.City, j.Establishment.State,
                j.Establishment.ZipCode, (double)j.Establishment.Latitude, (double)j.Establishment.Longitude),
            null));
}
