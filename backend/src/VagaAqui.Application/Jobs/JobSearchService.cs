using Microsoft.EntityFrameworkCore;
using VagaAqui.Application.Common;
using VagaAqui.Application.Common.Exceptions;
using VagaAqui.Application.Geo;
using VagaAqui.Application.Interfaces;
using VagaAqui.Domain.Common;
using VagaAqui.Domain.Entities;
using VagaAqui.Domain.Enums;

namespace VagaAqui.Application.Jobs;

public interface IJobSearchService
{
    Task<PagedResult<JobSummary>> SearchAsync(JobSearchFilters filters, CancellationToken cancellationToken);
    Task<PagedResult<JobSummary>> SearchNearbyAsync(NearbyJobsQuery query, CancellationToken cancellationToken);
    Task<JobMapResponse> GetMapMarkersAsync(MapJobsQuery query, CancellationToken cancellationToken);
}

/// <summary>
/// Buscas públicas. Somente vagas publicadas, dentro do prazo e de estabelecimentos com
/// coordenadas válidas (RN03, RN04).
/// </summary>
public sealed class JobSearchService(IAppDbContext db, TimeProvider timeProvider) : IJobSearchService
{
    /// <summary>Limite de marcadores do mapa de exploração, para proteger cliente e servidor.</summary>
    public const int MaxMapMarkers = 300;

    /// <summary>Maior área aceita no mapa de exploração (~ 2,5° ≈ 275 km de altura).</summary>
    public const double MaxMapSpanDegrees = 2.5;

    public async Task<PagedResult<JobSummary>> SearchAsync(JobSearchFilters filters, CancellationToken cancellationToken)
    {
        var page = new PageRequest { Page = filters.Page, PageSize = filters.PageSize };
        var query = ApplyFilters(PublicJobs(), filters);

        var total = await query.CountAsync(cancellationToken);
        var items = await Project(query
                .OrderByDescending(j => j.PublishedAt)
                .ThenByDescending(j => j.Id)
                .Skip(page.Skip)
                .Take(page.PageSize))
            .ToListAsync(cancellationToken);

        return new PagedResult<JobSummary>(items, total, page.Page, page.PageSize);
    }

    /// <summary>
    /// 1) valida ponto e raio; 2) pré-filtra no banco pelo retângulo envolvente (índice de lat/lng);
    /// 3) calcula Haversine para os candidatos; 4) descarta fora do raio; 5) ordena pela menor distância; 6) pagina.
    /// </summary>
    public async Task<PagedResult<JobSummary>> SearchNearbyAsync(NearbyJobsQuery query, CancellationToken cancellationToken)
    {
        var origin = ValidateOrigin(query);
        var radius = query.RadiusKm!.Value;
        if (!SearchRadius.IsAllowed(radius))
        {
            throw new ValidationException(nameof(query.RadiusKm),
                $"Raio inválido. Use {string.Join(", ", SearchRadius.AllowedKm)} km.");
        }

        var box = GeoMath.BoundingBoxAround(origin, radius);
        var minLat = (decimal)box.MinLatitude;
        var maxLat = (decimal)box.MaxLatitude;
        var minLon = (decimal)box.MinLongitude;
        var maxLon = (decimal)box.MaxLongitude;

        var candidates = await Project(ApplyFilters(PublicJobs(), query)
                .Where(j => j.Establishment.Latitude >= minLat && j.Establishment.Latitude <= maxLat
                            && j.Establishment.Longitude >= minLon && j.Establishment.Longitude <= maxLon))
            .ToListAsync(cancellationToken);

        var ranked = RankByDistance(candidates, origin, radius);
        var page = new PageRequest { Page = query.Page, PageSize = query.PageSize };
        var items = ranked.Skip(page.Skip).Take(page.PageSize).ToList();

        return new PagedResult<JobSummary>(items, ranked.Count, page.Page, page.PageSize);
    }

    public async Task<JobMapResponse> GetMapMarkersAsync(MapJobsQuery query, CancellationToken cancellationToken)
    {
        var (minLatD, maxLatD, minLonD, maxLonD) = (query.MinLatitude!.Value, query.MaxLatitude!.Value, query.MinLongitude!.Value, query.MaxLongitude!.Value);
        if (minLatD > maxLatD || minLonD > maxLonD)
        {
            throw new ValidationException(nameof(query.MinLatitude), "Área do mapa inválida.");
        }

        if (maxLatD - minLatD > MaxMapSpanDegrees || maxLonD - minLonD > MaxMapSpanDegrees)
        {
            throw new ValidationException(nameof(query.MinLatitude), "Aproxime o mapa para ver as vagas da região.");
        }

        var (minLat, maxLat, minLon, maxLon) = ((decimal)minLatD, (decimal)maxLatD, (decimal)minLonD, (decimal)maxLonD);
        var markers = await ApplyFilters(PublicJobs(), query)
            .Where(j => j.Establishment.Latitude >= minLat && j.Establishment.Latitude <= maxLat
                        && j.Establishment.Longitude >= minLon && j.Establishment.Longitude <= maxLon)
            .OrderByDescending(j => j.PublishedAt)
            .Take(MaxMapMarkers + 1)
            .Select(j => new JobMapMarker(j.Id, j.Title, j.Company.TradeName, j.EstablishmentId,
                (double)j.Establishment.Latitude, (double)j.Establishment.Longitude))
            .ToListAsync(cancellationToken);

        var truncated = markers.Count > MaxMapMarkers;
        return new JobMapResponse(truncated ? markers.Take(MaxMapMarkers).ToList() : markers, truncated);
    }

    /// <summary>Filtro exato por raio e ordenação (menor distância; empate: publicação mais recente).</summary>
    public static List<JobSummary> RankByDistance(IEnumerable<JobSummary> candidates, GeoPoint origin, double radiusKm) =>
        candidates
            .Select(j => j with { DistanceKm = Math.Round(GeoMath.HaversineKm(origin, new GeoPoint(j.Latitude, j.Longitude)), 2) })
            .Where(j => j.DistanceKm <= radiusKm)
            .OrderBy(j => j.DistanceKm)
            .ThenByDescending(j => j.PublishedAt)
            .ThenBy(j => j.Id)
            .ToList();

    private static GeoPoint ValidateOrigin(NearbyJobsQuery query)
    {
        var lat = query.Latitude!.Value;
        var lon = query.Longitude!.Value;
        if (!GeoCoordinate.IsValid(lat, lon))
        {
            throw new ValidationException(nameof(query.Latitude), "Coordenadas de referência inválidas.");
        }

        return new GeoPoint(lat, lon);
    }

    /// <summary>RN04 + RN03: publicadas, no prazo e com localização válida (exclui a "ilha nula" 0,0).</summary>
    private IQueryable<Job> PublicJobs()
    {
        var today = BrazilTime.Today(timeProvider);
        return db.Jobs.AsNoTracking()
            .Where(j => j.Status == JobStatus.Published && j.ApplicationDeadline >= today)
            .Where(j => j.Establishment.Latitude != 0 || j.Establishment.Longitude != 0);
    }

    private IQueryable<Job> ApplyFilters(IQueryable<Job> query, JobSearchFilters f)
    {
        // LIKE (e não string.Contains): o provider traduz Contains para LOCATE(), que diferencia acentos.
        // Com LIKE, a collation utf8mb4_0900_ai_ci ignora acentos e maiúsculas ("pao" encontra "Pão").
        var keyword = ContainsPattern(f.Keyword);
        if (keyword is not null)
        {
            query = query.Where(j => EF.Functions.Like(j.Title, keyword, LikeEscape)
                                     || EF.Functions.Like(j.Description, keyword, LikeEscape)
                                     || EF.Functions.Like(j.Company.TradeName, keyword, LikeEscape)
                                     || EF.Functions.Like(j.Category.Name, keyword, LikeEscape));
        }

        var title = ContainsPattern(f.Title);
        if (title is not null)
        {
            query = query.Where(j => EF.Functions.Like(j.Title, title, LikeEscape));
        }

        if (f.CategoryId is not null)
        {
            query = query.Where(j => j.CategoryId == f.CategoryId);
        }

        var city = ContainsPattern(f.City);
        if (city is not null)
        {
            query = query.Where(j => EF.Functions.Like(j.Establishment.City, city, LikeEscape));
        }

        if (f.ContractTypes is { Length: > 0 })
        {
            var types = f.ContractTypes.Distinct().ToList();
            query = query.Where(j => types.Contains(j.ContractType));
        }

        if (f.ExperienceLevels is { Length: > 0 })
        {
            var levels = f.ExperienceLevels.Distinct().ToList();
            query = query.Where(j => levels.Contains(j.ExperienceLevel));
        }

        if (f.SalaryFrom is not null)
        {
            var from = f.SalaryFrom.Value;
            query = query.Where(j => (j.SalaryMax ?? j.SalaryMin) >= from);
        }

        if (f.SalaryTo is not null)
        {
            var to = f.SalaryTo.Value;
            query = query.Where(j => (j.SalaryMin ?? j.SalaryMax) <= to);
        }

        if (f.PublishedWithinDays is not null)
        {
            var since = timeProvider.GetUtcNow().UtcDateTime.AddDays(-f.PublishedWithinDays.Value);
            query = query.Where(j => j.PublishedAt >= since);
        }

        return query;
    }

    // Escape "!" e não a barra invertida: o provider MySql.EntityFrameworkCore gera ESCAPE com a
    // barra sem escapá-la no literal SQL, o que causa erro de sintaxe no MySQL.
    private const string LikeEscape = "!";

    /// <summary>Padrão LIKE "contém", escapando os curingas digitados pelo usuário (% e _).</summary>
    public static string? ContainsPattern(string? text)
    {
        var clean = Input.Clean(text);
        if (clean is null)
        {
            return null;
        }

        var escaped = clean.Replace("!", "!!").Replace("%", "!%").Replace("_", "!_");
        return $"%{escaped}%";
    }

    private static IQueryable<JobSummary> Project(IQueryable<Job> query) =>
        query.Select(j => new JobSummary(
            j.Id,
            j.Title,
            j.CompanyId,
            j.Company.TradeName,
            j.Company.LogoFileName != null,
            j.CategoryId,
            j.Category.Name,
            j.Category.Icon,
            j.ContractType,
            j.ExperienceLevel,
            j.SalaryMin,
            j.SalaryMax,
            j.EstablishmentId,
            j.Establishment.Neighborhood,
            j.Establishment.City,
            j.Establishment.State,
            (double)j.Establishment.Latitude,
            (double)j.Establishment.Longitude,
            j.PublishedAt,
            j.ApplicationDeadline,
            null));
}
