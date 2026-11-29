using Microsoft.EntityFrameworkCore;
using VagaAqui.Application.Common.Exceptions;
using VagaAqui.Application.Interfaces;

namespace VagaAqui.Application.Candidates;

/// <summary>Perfil do candidato autenticado (versão inicial; edição completa na Etapa 4).</summary>
public sealed record CandidateProfileResponse(
    int Id,
    string FullName,
    string Email,
    string? Phone,
    string? City,
    string? State,
    string? ProfessionalSummary);

public interface ICandidateService
{
    Task<CandidateProfileResponse> GetMyProfileAsync(CancellationToken cancellationToken);
}

public sealed class CandidateService(IAppDbContext db, ICurrentUser currentUser) : ICandidateService
{
    public async Task<CandidateProfileResponse> GetMyProfileAsync(CancellationToken cancellationToken)
    {
        var userId = currentUser.RequireUserId();
        return await db.Candidates
                   .AsNoTracking()
                   .Where(c => c.UserId == userId)
                   .Select(c => new CandidateProfileResponse(
                       c.Id, c.FullName, c.User.Email, c.Phone, c.City, c.State, c.ProfessionalSummary))
                   .SingleOrDefaultAsync(cancellationToken)
               ?? throw new NotFoundException("Perfil de candidato não encontrado.");
    }
}
