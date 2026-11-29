using System.ComponentModel.DataAnnotations;
using VagaAqui.Application.Common;

namespace VagaAqui.Application.Companies;

public sealed record CompanyProfileResponse(
    int Id,
    string LegalName,
    string TradeName,
    string Email,
    string? Cnpj,
    string? Description,
    string? Website,
    string? Phone,
    bool HasLogo,
    DateTime UpdatedAt);

public sealed record UpdateCompanyProfileRequest
{
    [Required(ErrorMessage = "Informe a razão social.")]
    [MaxLength(150, ErrorMessage = "Use no máximo 150 caracteres.")]
    public string LegalName { get; init; } = string.Empty;

    [Required(ErrorMessage = "Informe o nome fantasia.")]
    [MaxLength(150, ErrorMessage = "Use no máximo 150 caracteres.")]
    public string TradeName { get; init; } = string.Empty;

    /// <summary>Opcional. Aceita com ou sem pontuação; é validado pelos dígitos verificadores.</summary>
    [MaxLength(18)]
    public string? Cnpj { get; init; }

    [MaxLength(3000, ErrorMessage = "Use no máximo 3000 caracteres.")]
    public string? Description { get; init; }

    [MaxLength(255)]
    [Url(ErrorMessage = "Informe um endereço completo, começando com https://.")]
    public string? Website { get; init; }

    [BrazilianPhone]
    public string? Phone { get; init; }
}

public sealed record EstablishmentResponse(
    int Id,
    string Name,
    string ZipCode,
    string Street,
    string Number,
    string? Complement,
    string Neighborhood,
    string City,
    string State,
    double Latitude,
    double Longitude,
    int JobsCount,
    int PublishedJobsCount);

public sealed record EstablishmentRequest
{
    [Required(ErrorMessage = "Informe um nome para identificar a unidade.")]
    [MaxLength(150)]
    public string Name { get; init; } = string.Empty;

    [Required(ErrorMessage = "Informe o CEP.")]
    [RegularExpression(@"^\d{5}-?\d{3}$", ErrorMessage = "Informe um CEP com 8 dígitos.")]
    public string ZipCode { get; init; } = string.Empty;

    [Required(ErrorMessage = "Informe o logradouro.")]
    [MaxLength(150)]
    public string Street { get; init; } = string.Empty;

    [Required(ErrorMessage = "Informe o número (use S/N se não houver).")]
    [MaxLength(20)]
    public string Number { get; init; } = string.Empty;

    [MaxLength(100)]
    public string? Complement { get; init; }

    [Required(ErrorMessage = "Informe o bairro.")]
    [MaxLength(100)]
    public string Neighborhood { get; init; } = string.Empty;

    [Required(ErrorMessage = "Informe a cidade.")]
    [MaxLength(100)]
    public string City { get; init; } = string.Empty;

    [Required(ErrorMessage = "Informe o estado.")]
    [BrazilianState]
    public string State { get; init; } = string.Empty;

    /// <summary>
    /// Coordenadas confirmadas (ou ajustadas) pela empresa no mapa. Se omitidas, a API geocodifica o endereço.
    /// </summary>
    [Range(-90, 90, ErrorMessage = "Latitude inválida.")]
    public double? Latitude { get; init; }

    [Range(-180, 180, ErrorMessage = "Longitude inválida.")]
    public double? Longitude { get; init; }
}

public sealed record CompanyDashboardResponse(
    int TotalJobs,
    int ActiveJobs,
    int DraftJobs,
    int PausedJobs,
    int ClosedOrExpiredJobs,
    int Establishments,
    int TotalApplications,
    int PendingApplications);
