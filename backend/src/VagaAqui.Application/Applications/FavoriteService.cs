using Microsoft.EntityFrameworkCore;
using VagaAqui.Application.Common;
using VagaAqui.Application.Common.Exceptions;
using VagaAqui.Application.Interfaces;
using VagaAqui.Application.Jobs;
using VagaAqui.Domain.Entities;
using VagaAqui.Domain.Enums;

namespace VagaAqui.Application.Applications;

public interface IFavoriteService
{
    Task AddAsync(int jobId, CancellationToken cancellationToken);
    Task RemoveAsync(int jobId, CancellationToken cancellationToken);
    Task<IReadOnlyList<FavoriteJobResponse>> ListMineAsync(CancellationToken cancellationToken);
}

/// <summary>Vagas salvas pelo candidato (RF10). Adicionar e remover são idempotentes.</summary>
public sealed class FavoriteService(IAppDbContext db, ICurrentUser currentUser, TimeProvider timeProvider) : IFavoriteService
{
    public async Task AddAsync(int jobId, CancellationToken cancellationToken)
    {
        var candidateId = await db.CandidateIdAsync(currentUser, cancellationToken);
        if (await db.Favorites.AnyAsync(f => f.CandidateId == candidateId && f.JobId == jobId, cancellationToken))
        {
            return;
        }

        var today = BrazilTime.Today(timeProvider);
        var available = await db.Jobs.AnyAsync(
            j => j.Id == jobId && j.Status == JobStatus.Published && j.ApplicationDeadline >= today, cancellationToken);
        if (!available)
        {
            throw new NotFoundException("Vaga não encontrada ou não está mais disponível.");
        }

        db.Favorites.Add(new Favorite { CandidateId = candidateId, JobId = jobId, CreatedAt = timeProvider.GetUtcNow().UtcDateTime });
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            // Clique duplo: a chave primária (candidato, vaga) já garante que o favorito existe.
        }
    }

    public async Task RemoveAsync(int jobId, CancellationToken cancellationToken)
    {
        var candidateId = await db.CandidateIdAsync(currentUser, cancellationToken);
        var favorite = await db.Favorites.SingleOrDefaultAsync(f => f.CandidateId == candidateId && f.JobId == jobId, cancellationToken);
        if (favorite is not null)
        {
            db.Favorites.Remove(favorite);
            await db.SaveChangesAsync(cancellationToken);
        }
    }

    public async Task<IReadOnlyList<FavoriteJobResponse>> ListMineAsync(CancellationToken cancellationToken)
    {
        var candidateId = await db.CandidateIdAsync(currentUser, cancellationToken);
        var today = BrazilTime.Today(timeProvider);

        return await db.Favorites.AsNoTracking()
            .Where(f => f.CandidateId == candidateId)
            .OrderByDescending(f => f.CreatedAt)
            .Select(f => new FavoriteJobResponse(
                f.CreatedAt,
                f.Job.Status == JobStatus.Published && f.Job.ApplicationDeadline >= today,
                new JobSummary(
                    f.Job.Id, f.Job.Title, f.Job.CompanyId, f.Job.Company.TradeName, f.Job.Company.LogoFileName != null,
                    f.Job.CategoryId, f.Job.Category.Name, f.Job.Category.Icon, f.Job.ContractType, f.Job.ExperienceLevel,
                    f.Job.SalaryMin, f.Job.SalaryMax, f.Job.EstablishmentId, f.Job.Establishment.Neighborhood,
                    f.Job.Establishment.City, f.Job.Establishment.State,
                    (double)f.Job.Establishment.Latitude, (double)f.Job.Establishment.Longitude,
                    f.Job.PublishedAt, f.Job.ApplicationDeadline, null)))
            .ToListAsync(cancellationToken);
    }
}
