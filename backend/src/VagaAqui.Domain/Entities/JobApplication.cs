using VagaAqui.Domain.Enums;

namespace VagaAqui.Domain.Entities;

/// <summary>Candidatura de um candidato a uma vaga. Única por par (candidato, vaga).</summary>
public class JobApplication
{
    public int Id { get; set; }
    public int CandidateId { get; set; }
    public int JobId { get; set; }
    /// <summary>Currículo vigente no momento da candidatura.</summary>
    public int? ResumeId { get; set; }
    public string? Message { get; set; }
    public ApplicationStatus Status { get; set; } = ApplicationStatus.Submitted;
    public DateTime AppliedAt { get; set; }
    public DateTime StatusUpdatedAt { get; set; }

    public Candidate Candidate { get; set; } = null!;
    public Job Job { get; set; } = null!;
    public Resume? Resume { get; set; }
}
