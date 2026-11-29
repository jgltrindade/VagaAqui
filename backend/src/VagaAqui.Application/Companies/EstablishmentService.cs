using Microsoft.EntityFrameworkCore;
using VagaAqui.Application.Common;
using VagaAqui.Application.Common.Exceptions;
using VagaAqui.Application.Geocoding;
using VagaAqui.Application.Interfaces;
using VagaAqui.Domain.Common;
using VagaAqui.Domain.Entities;
using VagaAqui.Domain.Enums;
using VagaAqui.Domain.Exceptions;

namespace VagaAqui.Application.Companies;

public interface IEstablishmentService
{
    Task<IReadOnlyList<EstablishmentResponse>> ListMineAsync(CancellationToken cancellationToken);
    Task<EstablishmentResponse> CreateAsync(EstablishmentRequest request, CancellationToken cancellationToken);
    Task<EstablishmentResponse> UpdateAsync(int id, EstablishmentRequest request, CancellationToken cancellationToken);
    Task DeleteAsync(int id, CancellationToken cancellationToken);
}

/// <summary>Unidades físicas da empresa. Toda unidade tem coordenadas válidas (RN03), confirmadas no mapa ou geocodificadas.</summary>
public sealed class EstablishmentService(
    IAppDbContext db,
    ICurrentUser currentUser,
    IGeocodingService geocoding) : IEstablishmentService
{
    public const int MaxEstablishmentsPerCompany = 50;

    public async Task<IReadOnlyList<EstablishmentResponse>> ListMineAsync(CancellationToken cancellationToken)
    {
        var companyId = await db.CompanyIdAsync(currentUser, cancellationToken);
        return await Project(db.Establishments.Where(e => e.CompanyId == companyId).OrderBy(e => e.Name))
            .ToListAsync(cancellationToken);
    }

    public async Task<EstablishmentResponse> CreateAsync(EstablishmentRequest request, CancellationToken cancellationToken)
    {
        var companyId = await db.CompanyIdAsync(currentUser, cancellationToken);
        if (await db.Establishments.CountAsync(e => e.CompanyId == companyId, cancellationToken) >= MaxEstablishmentsPerCompany)
        {
            throw new DomainException($"Limite de {MaxEstablishmentsPerCompany} estabelecimentos por empresa atingido.");
        }

        var establishment = new Establishment { CompanyId = companyId };
        await ApplyAsync(establishment, request, cancellationToken);
        db.Establishments.Add(establishment);
        await db.SaveChangesAsync(cancellationToken);

        return await GetAsync(companyId, establishment.Id, cancellationToken);
    }

    public async Task<EstablishmentResponse> UpdateAsync(int id, EstablishmentRequest request, CancellationToken cancellationToken)
    {
        var companyId = await db.CompanyIdAsync(currentUser, cancellationToken);
        var establishment = await db.Establishments.SingleOrDefaultAsync(e => e.Id == id && e.CompanyId == companyId, cancellationToken)
                            ?? throw new NotFoundException("Estabelecimento não encontrado.");

        await ApplyAsync(establishment, request, cancellationToken);
        await db.SaveChangesAsync(cancellationToken);

        return await GetAsync(companyId, id, cancellationToken);
    }

    public async Task DeleteAsync(int id, CancellationToken cancellationToken)
    {
        var companyId = await db.CompanyIdAsync(currentUser, cancellationToken);
        var establishment = await db.Establishments.SingleOrDefaultAsync(e => e.Id == id && e.CompanyId == companyId, cancellationToken)
                            ?? throw new NotFoundException("Estabelecimento não encontrado.");

        if (await db.Jobs.AnyAsync(j => j.EstablishmentId == id, cancellationToken))
        {
            throw new ConflictException(
                "Este estabelecimento possui vagas vinculadas. Exclua ou transfira as vagas antes de removê-lo.");
        }

        db.Establishments.Remove(establishment);
        await db.SaveChangesAsync(cancellationToken);
    }

    private async Task ApplyAsync(Establishment establishment, EstablishmentRequest request, CancellationToken cancellationToken)
    {
        establishment.Name = Input.Required(request.Name);
        establishment.ZipCode = Input.Digits(request.ZipCode)!;
        establishment.Street = Input.Required(request.Street);
        establishment.Number = Input.Required(request.Number);
        establishment.Complement = Input.Clean(request.Complement);
        establishment.Neighborhood = Input.Required(request.Neighborhood);
        establishment.City = Input.Required(request.City);
        establishment.State = request.State.Trim().ToUpperInvariant();

        if (request.Latitude is not null && request.Longitude is not null)
        {
            if (!GeoCoordinate.IsValid(request.Latitude.Value, request.Longitude.Value))
            {
                throw new ValidationException(nameof(request.Latitude), "Coordenadas inválidas. Marque o local no mapa.");
            }

            establishment.Latitude = Math.Round((decimal)request.Latitude.Value, 6);
            establishment.Longitude = Math.Round((decimal)request.Longitude.Value, 6);
            return;
        }

        var result = await geocoding.GeocodeAddressAsync(new AddressQuery
        {
            Street = establishment.Street,
            Number = establishment.Number,
            Neighborhood = establishment.Neighborhood,
            City = establishment.City,
            State = establishment.State,
            ZipCode = establishment.ZipCode,
        }, cancellationToken);

        if (result is null || !GeoCoordinate.IsValid(result.Latitude, result.Longitude))
        {
            throw new DomainException(
                "Não foi possível localizar este endereço automaticamente. Confira os dados ou marque o local no mapa.");
        }

        establishment.Latitude = Math.Round((decimal)result.Latitude, 6);
        establishment.Longitude = Math.Round((decimal)result.Longitude, 6);
    }

    private Task<EstablishmentResponse> GetAsync(int companyId, int id, CancellationToken cancellationToken) =>
        Project(db.Establishments.Where(e => e.CompanyId == companyId && e.Id == id)).SingleAsync(cancellationToken);

    private static IQueryable<EstablishmentResponse> Project(IQueryable<Establishment> query) =>
        query.Select(e => new EstablishmentResponse(
            e.Id, e.Name, e.ZipCode, e.Street, e.Number, e.Complement, e.Neighborhood, e.City, e.State,
            (double)e.Latitude, (double)e.Longitude,
            e.Jobs.Count(),
            e.Jobs.Count(j => j.Status == JobStatus.Published)));
}
