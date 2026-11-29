using System.ComponentModel.DataAnnotations;
using VagaAqui.Domain.Enums;

namespace VagaAqui.Application.Jobs;

/// <summary>Filtros comuns à busca tradicional e à busca por proximidade (RF06).</summary>
public record JobSearchFilters
{
    /// <summary>Palavra-chave: título, descrição, empresa ou categoria (sem diferenciar acentos e maiúsculas).</summary>
    [MaxLength(100)]
    public string? Keyword { get; init; }

    /// <summary>Cargo: busca no título da vaga.</summary>
    [MaxLength(100)]
    public string? Title { get; init; }

    public int? CategoryId { get; init; }

    [MaxLength(100)]
    public string? City { get; init; }

    /// <summary>Um ou mais tipos de contratação (parâmetro repetido na query string).</summary>
    public ContractType[]? ContractTypes { get; init; }

    public ExperienceLevel[]? ExperienceLevels { get; init; }

    /// <summary>Faixa salarial desejada: vagas cuja faixa se sobrepõe a [SalaryFrom, SalaryTo]. Vagas sem salário informado ficam de fora.</summary>
    [Range(0, 9_999_999)]
    public decimal? SalaryFrom { get; init; }

    [Range(0, 9_999_999)]
    public decimal? SalaryTo { get; init; }

    /// <summary>Publicadas nos últimos N dias.</summary>
    [Range(1, 365)]
    public int? PublishedWithinDays { get; init; }

    [Range(1, int.MaxValue)]
    public int Page { get; init; } = 1;

    [Range(1, 50)]
    public int PageSize { get; init; } = 20;
}

/// <summary>Busca por proximidade (RF07): ponto de referência + raio em km + filtros.</summary>
public sealed record NearbyJobsQuery : JobSearchFilters
{
    [Required(ErrorMessage = "Informe a latitude.")]
    [Range(-90, 90, ErrorMessage = "Latitude inválida.")]
    public double? Latitude { get; init; }

    [Required(ErrorMessage = "Informe a longitude.")]
    [Range(-180, 180, ErrorMessage = "Longitude inválida.")]
    public double? Longitude { get; init; }

    /// <summary>1, 3, 5, 10, 15, 25 ou 50 km.</summary>
    [Required(ErrorMessage = "Informe o raio da busca.")]
    public double? RadiusKm { get; init; }
}

/// <summary>Marcadores de uma área visível do mapa (exploração sem ponto de referência).</summary>
public sealed record MapJobsQuery : JobSearchFilters
{
    [Required, Range(-90, 90)]
    public double? MinLatitude { get; init; }

    [Required, Range(-90, 90)]
    public double? MaxLatitude { get; init; }

    [Required, Range(-180, 180)]
    public double? MinLongitude { get; init; }

    [Required, Range(-180, 180)]
    public double? MaxLongitude { get; init; }
}

/// <summary>Resumo de vaga para listagens, cards e marcadores.</summary>
public sealed record JobSummary(
    int Id,
    string Title,
    int CompanyId,
    string CompanyName,
    bool CompanyHasLogo,
    int CategoryId,
    string CategoryName,
    string CategoryIcon,
    ContractType ContractType,
    ExperienceLevel ExperienceLevel,
    decimal? SalaryMin,
    decimal? SalaryMax,
    int EstablishmentId,
    string Neighborhood,
    string City,
    string State,
    double Latitude,
    double Longitude,
    DateTime? PublishedAt,
    DateOnly ApplicationDeadline,
    // Distância em linha reta até o ponto de referência (somente na busca por proximidade).
    double? DistanceKm);

/// <summary>Marcador compacto do mapa de exploração.</summary>
public sealed record JobMapMarker(int Id, string Title, string CompanyName, int EstablishmentId, double Latitude, double Longitude);

public sealed record JobMapResponse(IReadOnlyList<JobMapMarker> Markers, bool Truncated);
