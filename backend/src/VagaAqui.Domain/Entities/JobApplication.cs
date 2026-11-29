using VagaAqui.Domain.Enums;
using VagaAqui.Domain.Exceptions;

namespace VagaAqui.Domain.Entities;

/// <summary>Candidatura de um candidato a uma vaga. Única por par (candidato, vaga) — RN08.</summary>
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

    /// <summary>Aprovada, não selecionada ou cancelada: o processo terminou e o status não muda mais.</summary>
    public bool IsFinished => Status is ApplicationStatus.Approved or ApplicationStatus.Rejected or ApplicationStatus.Cancelled;

    /// <summary>Status que a empresa pode definir a partir do atual (o processo só avança).</summary>
    public static IReadOnlyList<ApplicationStatus> CompanyTransitionsFrom(ApplicationStatus status) => status switch
    {
        ApplicationStatus.Submitted =>
            [ApplicationStatus.UnderReview, ApplicationStatus.InSelection, ApplicationStatus.Approved, ApplicationStatus.Rejected],
        ApplicationStatus.UnderReview => [ApplicationStatus.InSelection, ApplicationStatus.Approved, ApplicationStatus.Rejected],
        ApplicationStatus.InSelection => [ApplicationStatus.Approved, ApplicationStatus.Rejected],
        _ => [],
    };

    /// <summary>A empresa avança o processo seletivo. Não pode cancelar nem voltar para "enviada".</summary>
    public void ChangeStatusByCompany(ApplicationStatus target, DateTime utcNow)
    {
        if (IsFinished)
        {
            throw new DomainException(Status == ApplicationStatus.Cancelled
                ? "O candidato cancelou esta candidatura."
                : "Esta candidatura já foi finalizada e não pode mais ser alterada.");
        }

        if (!CompanyTransitionsFrom(Status).Contains(target))
        {
            throw new DomainException("Mudança de status não permitida para esta candidatura.");
        }

        Status = target;
        StatusUpdatedAt = utcNow;
    }

    /// <summary>O candidato desiste da candidatura enquanto o processo não terminou.</summary>
    public void Cancel(DateTime utcNow)
    {
        if (IsFinished)
        {
            throw new DomainException(Status == ApplicationStatus.Cancelled
                ? "Esta candidatura já foi cancelada."
                : "O processo seletivo desta candidatura já foi finalizado.");
        }

        Status = ApplicationStatus.Cancelled;
        StatusUpdatedAt = utcNow;
    }
}
