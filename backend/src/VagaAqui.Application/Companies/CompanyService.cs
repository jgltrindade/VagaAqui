using Microsoft.EntityFrameworkCore;
using VagaAqui.Application.Common.Exceptions;
using VagaAqui.Application.Interfaces;

namespace VagaAqui.Application.Companies;

/// <summary>Perfil da empresa autenticada (versão inicial; edição completa na Etapa 4).</summary>
public sealed record CompanyProfileResponse(
    int Id,
    string LegalName,
    string TradeName,
    string Email,
    string? Cnpj,
    string? Description,
    string? Website,
    string? Phone);

public interface ICompanyService
{
    Task<CompanyProfileResponse> GetMyProfileAsync(CancellationToken cancellationToken);
}

public sealed class CompanyService(IAppDbContext db, ICurrentUser currentUser) : ICompanyService
{
    public async Task<CompanyProfileResponse> GetMyProfileAsync(CancellationToken cancellationToken)
    {
        var userId = currentUser.RequireUserId();
        return await db.Companies
                   .AsNoTracking()
                   .Where(c => c.UserId == userId)
                   .Select(c => new CompanyProfileResponse(
                       c.Id, c.LegalName, c.TradeName, c.User.Email, c.Cnpj, c.Description, c.Website, c.Phone))
                   .SingleOrDefaultAsync(cancellationToken)
               ?? throw new NotFoundException("Perfil de empresa não encontrado.");
    }
}
