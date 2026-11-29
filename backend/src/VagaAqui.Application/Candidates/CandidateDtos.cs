using System.ComponentModel.DataAnnotations;
using VagaAqui.Application.Common;
using VagaAqui.Domain.Enums;

namespace VagaAqui.Application.Candidates;

public sealed record ExperienceDto
{
    [Required(ErrorMessage = "Informe a empresa.")]
    [MaxLength(150)]
    public string CompanyName { get; init; } = string.Empty;

    [Required(ErrorMessage = "Informe o cargo.")]
    [MaxLength(150)]
    public string Position { get; init; } = string.Empty;

    [Required(ErrorMessage = "Informe a data de início.")]
    public DateOnly? StartDate { get; init; }

    /// <summary>Vazio quando é o emprego atual.</summary>
    public DateOnly? EndDate { get; init; }

    [MaxLength(2000)]
    public string? Description { get; init; }
}

public sealed record EducationDto
{
    [Required(ErrorMessage = "Informe a instituição.")]
    [MaxLength(150)]
    public string Institution { get; init; } = string.Empty;

    [Required(ErrorMessage = "Informe o curso.")]
    [MaxLength(150)]
    public string Course { get; init; } = string.Empty;

    [Required(ErrorMessage = "Informe o nível.")]
    [EnumDataType(typeof(EducationLevel), ErrorMessage = "Nível de formação inválido.")]
    public EducationLevel? Level { get; init; }

    [Required(ErrorMessage = "Informe a data de início.")]
    public DateOnly? StartDate { get; init; }

    /// <summary>Vazio quando a formação está em andamento.</summary>
    public DateOnly? EndDate { get; init; }
}

public sealed record ResumeInfo(int Id, string FileName, long SizeBytes, DateTime UploadedAt);

public sealed record CandidateProfileResponse(
    int Id,
    string FullName,
    string Email,
    string? Phone,
    string? City,
    string? State,
    string? ProfessionalSummary,
    IReadOnlyList<ExperienceDto> Experiences,
    IReadOnlyList<EducationDto> Educations,
    IReadOnlyList<string> Skills,
    ResumeInfo? Resume);

/// <summary>Atualização completa do perfil: as listas substituem as anteriores.</summary>
public sealed record UpdateCandidateProfileRequest
{
    public const int MaxExperiences = 20;
    public const int MaxEducations = 10;
    public const int MaxSkills = 30;

    [Required(ErrorMessage = "Informe seu nome completo.")]
    [MaxLength(150)]
    public string FullName { get; init; } = string.Empty;

    [BrazilianPhone]
    public string? Phone { get; init; }

    [MaxLength(100)]
    public string? City { get; init; }

    [BrazilianState]
    public string? State { get; init; }

    [MaxLength(3000, ErrorMessage = "Use no máximo 3000 caracteres.")]
    public string? ProfessionalSummary { get; init; }

    [MaxLength(MaxExperiences, ErrorMessage = "Informe no máximo 20 experiências.")]
    public IReadOnlyList<ExperienceDto> Experiences { get; init; } = [];

    [MaxLength(MaxEducations, ErrorMessage = "Informe no máximo 10 formações.")]
    public IReadOnlyList<EducationDto> Educations { get; init; } = [];

    [MaxLength(MaxSkills, ErrorMessage = "Informe no máximo 30 habilidades.")]
    public IReadOnlyList<string> Skills { get; init; } = [];
}
