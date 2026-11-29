using System.ComponentModel.DataAnnotations;
using VagaAqui.Application.Candidates;
using VagaAqui.Application.Jobs;
using VagaAqui.Domain.Enums;

namespace VagaAqui.Application.Applications;

public sealed record ApplyRequest
{
    /// <summary>Mensagem opcional para a empresa (apresentação, disponibilidade).</summary>
    [MaxLength(1000, ErrorMessage = "Use no máximo 1000 caracteres.")]
    public string? Message { get; init; }
}

public sealed record ChangeApplicationStatusRequest
{
    [Required(ErrorMessage = "Informe o novo status.")]
    [EnumDataType(typeof(ApplicationStatus), ErrorMessage = "Status inválido.")]
    public ApplicationStatus? Status { get; init; }
}

/// <summary>Candidatura vista pelo candidato: dados da vaga e andamento do processo.</summary>
public sealed record MyApplicationResponse(
    int Id,
    ApplicationStatus Status,
    DateTime AppliedAt,
    DateTime StatusUpdatedAt,
    string? Message,
    bool HasResume,
    int JobId,
    string JobTitle,
    JobStatus JobStatus,
    bool JobIsExpired,
    string CompanyName,
    string Neighborhood,
    string City,
    string State);

/// <summary>Candidato na lista de candidaturas de uma vaga (visão da empresa).</summary>
public sealed record JobApplicantResponse(
    int Id,
    ApplicationStatus Status,
    DateTime AppliedAt,
    DateTime StatusUpdatedAt,
    bool HasResume,
    string CandidateName,
    string? City,
    string? State,
    string? ProfessionalSummary,
    IReadOnlyList<string> Skills);

public sealed record JobApplicantsResponse(
    int JobId,
    string JobTitle,
    JobStatus JobStatus,
    IReadOnlyList<JobApplicantResponse> Applications);

/// <summary>Detalhe de uma candidatura para a empresa dona da vaga: perfil profissional completo.</summary>
public sealed record ApplicationDetailsResponse(
    int Id,
    ApplicationStatus Status,
    DateTime AppliedAt,
    DateTime StatusUpdatedAt,
    string? Message,
    bool HasResume,
    string? ResumeFileName,
    int JobId,
    string JobTitle,
    IReadOnlyList<ApplicationStatus> AllowedNextStatuses,
    ApplicantProfile Candidate);

/// <summary>
/// Dados do candidato compartilhados com a empresa porque ele se candidatou a uma vaga dela.
/// Não são expostos em nenhuma rota pública.
/// </summary>
public sealed record ApplicantProfile(
    string FullName,
    string Email,
    string? Phone,
    string? City,
    string? State,
    string? ProfessionalSummary,
    IReadOnlyList<ExperienceDto> Experiences,
    IReadOnlyList<EducationDto> Educations,
    IReadOnlyList<string> Skills);

/// <summary>Vaga favorita: resumo e se ainda aceita candidaturas.</summary>
public sealed record FavoriteJobResponse(DateTime SavedAt, bool IsAvailable, JobSummary Job);
