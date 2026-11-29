using Microsoft.EntityFrameworkCore;
using VagaAqui.Application.Common;
using VagaAqui.Application.Common.Exceptions;
using VagaAqui.Application.Files;
using VagaAqui.Application.Interfaces;
using VagaAqui.Domain.Common;
using VagaAqui.Domain.Enums;

namespace VagaAqui.Application.Companies;

public interface ICompanyService
{
    Task<CompanyProfileResponse> GetMyProfileAsync(CancellationToken cancellationToken);
    Task<CompanyProfileResponse> UpdateMyProfileAsync(UpdateCompanyProfileRequest request, CancellationToken cancellationToken);
    Task<CompanyProfileResponse> UpdateLogoAsync(UploadedFile file, CancellationToken cancellationToken);
    Task RemoveLogoAsync(CancellationToken cancellationToken);
    Task<StoredFile> GetLogoAsync(int companyId, CancellationToken cancellationToken);
    Task<CompanyDashboardResponse> GetDashboardAsync(CancellationToken cancellationToken);
}

public sealed class CompanyService(
    IAppDbContext db,
    ICurrentUser currentUser,
    IFileStorage fileStorage,
    TimeProvider timeProvider) : ICompanyService
{
    private static readonly FileKind[] LogoKinds = [FileValidation.Png, FileValidation.Jpeg, FileValidation.Webp];

    public async Task<CompanyProfileResponse> GetMyProfileAsync(CancellationToken cancellationToken)
    {
        var companyId = await db.CompanyIdAsync(currentUser, cancellationToken);
        return await LoadProfileAsync(companyId, cancellationToken);
    }

    public async Task<CompanyProfileResponse> UpdateMyProfileAsync(UpdateCompanyProfileRequest request, CancellationToken cancellationToken)
    {
        var companyId = await db.CompanyIdAsync(currentUser, cancellationToken);
        var company = await db.Companies.SingleAsync(c => c.Id == companyId, cancellationToken);

        string? cnpj = null;
        if (!string.IsNullOrWhiteSpace(request.Cnpj))
        {
            if (!Cnpj.IsValid(request.Cnpj))
            {
                throw new ValidationException(nameof(request.Cnpj), "CNPJ inválido. Confira os números digitados.");
            }

            cnpj = Cnpj.Normalize(request.Cnpj);
            if (await db.Companies.AnyAsync(c => c.Cnpj == cnpj && c.Id != companyId, cancellationToken))
            {
                throw new ConflictException("Este CNPJ já está cadastrado em outra conta.");
            }
        }

        var website = Input.Clean(request.Website);
        if (website is not null && !website.StartsWith("https://", StringComparison.OrdinalIgnoreCase)
            && !website.StartsWith("http://", StringComparison.OrdinalIgnoreCase))
        {
            throw new ValidationException(nameof(request.Website), "Informe um endereço completo, começando com https://.");
        }

        company.LegalName = Input.Required(request.LegalName);
        company.TradeName = Input.Required(request.TradeName);
        company.Cnpj = cnpj;
        company.Description = Input.Clean(request.Description);
        company.Website = website;
        company.Phone = Input.Digits(request.Phone);
        await db.SaveChangesAsync(cancellationToken);

        return await LoadProfileAsync(companyId, cancellationToken);
    }

    public async Task<CompanyProfileResponse> UpdateLogoAsync(UploadedFile file, CancellationToken cancellationToken)
    {
        var companyId = await db.CompanyIdAsync(currentUser, cancellationToken);
        var (kind, content) = await FileValidation.ReadAndValidateAsync(
            file, FileValidation.MaxLogoBytes, LogoKinds, "file", cancellationToken);

        await using (content)
        {
            var company = await db.Companies.SingleAsync(c => c.Id == companyId, cancellationToken);
            var previous = company.LogoFileName;
            company.LogoFileName = await fileStorage.SaveAsync(FileCategory.Logo, content, kind.Extension, cancellationToken);
            await db.SaveChangesAsync(cancellationToken);

            if (previous is not null)
            {
                await fileStorage.DeleteAsync(FileCategory.Logo, previous, cancellationToken);
            }
        }

        return await LoadProfileAsync(companyId, cancellationToken);
    }

    public async Task RemoveLogoAsync(CancellationToken cancellationToken)
    {
        var companyId = await db.CompanyIdAsync(currentUser, cancellationToken);
        var company = await db.Companies.SingleAsync(c => c.Id == companyId, cancellationToken);
        if (company.LogoFileName is null)
        {
            return;
        }

        var previous = company.LogoFileName;
        company.LogoFileName = null;
        await db.SaveChangesAsync(cancellationToken);
        await fileStorage.DeleteAsync(FileCategory.Logo, previous, cancellationToken);
    }

    public async Task<StoredFile> GetLogoAsync(int companyId, CancellationToken cancellationToken)
    {
        var fileName = await db.Companies.Where(c => c.Id == companyId).Select(c => c.LogoFileName).SingleOrDefaultAsync(cancellationToken);
        var stream = fileName is null ? null : await fileStorage.OpenReadAsync(FileCategory.Logo, fileName, cancellationToken);
        return stream is null
            ? throw new NotFoundException("Logotipo não encontrado.")
            : new StoredFile(stream, FileValidation.ContentTypeFor(fileName!), fileName!);
    }

    public async Task<CompanyDashboardResponse> GetDashboardAsync(CancellationToken cancellationToken)
    {
        var companyId = await db.CompanyIdAsync(currentUser, cancellationToken);
        var today = BrazilTime.Today(timeProvider);

        var jobs = await db.Jobs
            .Where(j => j.CompanyId == companyId)
            .GroupBy(j => 1)
            .Select(g => new
            {
                Total = g.Count(),
                Active = g.Count(j => j.Status == JobStatus.Published && j.ApplicationDeadline >= today),
                Draft = g.Count(j => j.Status == JobStatus.Draft),
                Paused = g.Count(j => j.Status == JobStatus.Paused),
                ClosedOrExpired = g.Count(j => j.Status == JobStatus.Closed
                                               || (j.Status == JobStatus.Published && j.ApplicationDeadline < today)),
            })
            .SingleOrDefaultAsync(cancellationToken);

        var establishments = await db.Establishments.CountAsync(e => e.CompanyId == companyId, cancellationToken);
        var applications = db.Applications.Where(a => a.Job.CompanyId == companyId);
        var totalApplications = await applications.CountAsync(cancellationToken);
        var pendingApplications = await applications.CountAsync(
            a => a.Status == ApplicationStatus.Submitted || a.Status == ApplicationStatus.UnderReview, cancellationToken);

        return new CompanyDashboardResponse(
            jobs?.Total ?? 0, jobs?.Active ?? 0, jobs?.Draft ?? 0, jobs?.Paused ?? 0, jobs?.ClosedOrExpired ?? 0,
            establishments, totalApplications, pendingApplications);
    }

    private async Task<CompanyProfileResponse> LoadProfileAsync(int companyId, CancellationToken cancellationToken) =>
        await db.Companies
            .AsNoTracking()
            .Where(c => c.Id == companyId)
            .Select(c => new CompanyProfileResponse(
                c.Id, c.LegalName, c.TradeName, c.User.Email, c.Cnpj, c.Description, c.Website, c.Phone,
                c.LogoFileName != null, c.UpdatedAt))
            .SingleAsync(cancellationToken);
}
