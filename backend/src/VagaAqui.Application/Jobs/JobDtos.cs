using System.ComponentModel.DataAnnotations;
using VagaAqui.Domain.Enums;

namespace VagaAqui.Application.Jobs;

public sealed record JobRequest
{
    [Required(ErrorMessage = "Informe o título da vaga.")]
    [MaxLength(150, ErrorMessage = "Use no máximo 150 caracteres.")]
    public string Title { get; init; } = string.Empty;

    [Required(ErrorMessage = "Descreva a vaga.")]
    [MaxLength(5000, ErrorMessage = "Use no máximo 5000 caracteres.")]
    public string Description { get; init; } = string.Empty;

    [Required(ErrorMessage = "Informe as responsabilidades.")]
    [MaxLength(5000, ErrorMessage = "Use no máximo 5000 caracteres.")]
    public string Responsibilities { get; init; } = string.Empty;

    [Required(ErrorMessage = "Informe os requisitos.")]
    [MaxLength(5000, ErrorMessage = "Use no máximo 5000 caracteres.")]
    public string Requirements { get; init; } = string.Empty;

    [MaxLength(5000, ErrorMessage = "Use no máximo 5000 caracteres.")]
    public string? DesirableRequirements { get; init; }

    [Range(0, 9_999_999, ErrorMessage = "Informe um valor entre 0 e 9.999.999.")]
    public decimal? SalaryMin { get; init; }

    [Range(0, 9_999_999, ErrorMessage = "Informe um valor entre 0 e 9.999.999.")]
    public decimal? SalaryMax { get; init; }

    [Required(ErrorMessage = "Informe o tipo de contratação.")]
    [EnumDataType(typeof(ContractType), ErrorMessage = "Tipo de contratação inválido.")]
    public ContractType? ContractType { get; init; }

    [Required(ErrorMessage = "Informe a jornada de trabalho.")]
    [MaxLength(150, ErrorMessage = "Use no máximo 150 caracteres.")]
    public string WorkSchedule { get; init; } = string.Empty;

    [MaxLength(3000, ErrorMessage = "Use no máximo 3000 caracteres.")]
    public string? Benefits { get; init; }

    [Required(ErrorMessage = "Informe o nível de experiência.")]
    [EnumDataType(typeof(ExperienceLevel), ErrorMessage = "Nível de experiência inválido.")]
    public ExperienceLevel? ExperienceLevel { get; init; }

    [Required(ErrorMessage = "Informe a categoria.")]
    public int? CategoryId { get; init; }

    [Required(ErrorMessage = "Informe o estabelecimento.")]
    public int? EstablishmentId { get; init; }

    [Required(ErrorMessage = "Informe a data limite para candidatura.")]
    public DateOnly? ApplicationDeadline { get; init; }
}

public sealed record ChangeJobStatusRequest
{
    [Required(ErrorMessage = "Informe o novo status.")]
    [EnumDataType(typeof(JobStatus), ErrorMessage = "Status inválido.")]
    public JobStatus? Status { get; init; }
}

public sealed record CategoryResponse(int Id, string Name, string Slug, string Icon);

public sealed record JobCompanyInfo(int Id, string TradeName, string? Description, string? Website, bool HasLogo);

public sealed record JobEstablishmentInfo(
    int Id,
    string Name,
    string Street,
    string Number,
    string? Complement,
    string Neighborhood,
    string City,
    string State,
    string ZipCode,
    double Latitude,
    double Longitude);

/// <summary>Detalhes completos de uma vaga.</summary>
public sealed record JobDetailsResponse(
    int Id,
    string Title,
    string Description,
    string Responsibilities,
    string Requirements,
    string? DesirableRequirements,
    decimal? SalaryMin,
    decimal? SalaryMax,
    ContractType ContractType,
    string WorkSchedule,
    string? Benefits,
    ExperienceLevel ExperienceLevel,
    JobStatus Status,
    DateTime? PublishedAt,
    DateOnly ApplicationDeadline,
    bool IsExpired,
    DateTime UpdatedAt,
    CategoryResponse Category,
    JobCompanyInfo Company,
    JobEstablishmentInfo Establishment,
    JobViewerContext? Viewer);

/// <summary>Situação do candidato autenticado em relação à vaga (nulo para visitantes e empresas).</summary>
public sealed record JobViewerContext(bool IsFavorite, int? ApplicationId, ApplicationStatus? ApplicationStatus);

/// <summary>Item da listagem de vagas da própria empresa (inclui rascunhos e encerradas).</summary>
public sealed record CompanyJobListItem(
    int Id,
    string Title,
    JobStatus Status,
    bool IsExpired,
    DateOnly ApplicationDeadline,
    DateTime? PublishedAt,
    DateTime UpdatedAt,
    string CategoryName,
    int EstablishmentId,
    string EstablishmentName,
    string City,
    int ApplicationsCount,
    int PendingApplicationsCount);

public sealed record CompanyJobsQuery
{
    public JobStatus? Status { get; init; }

    [Range(1, int.MaxValue)]
    public int Page { get; init; } = 1;

    [Range(1, 50)]
    public int PageSize { get; init; } = 20;
}
