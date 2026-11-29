namespace VagaAqui.Domain.Entities;

/// <summary>
/// Currículo em PDF. O arquivo fica fora da área pública, com nome aleatório (<see cref="StoredFileName"/>).
/// Versões anteriores são mantidas enquanto estiverem vinculadas a candidaturas.
/// </summary>
public class Resume
{
    public int Id { get; set; }
    public int CandidateId { get; set; }
    public string OriginalFileName { get; set; } = null!;
    public string StoredFileName { get; set; } = null!;
    public long SizeBytes { get; set; }
    public bool IsCurrent { get; set; }
    public DateTime UploadedAt { get; set; }

    public Candidate Candidate { get; set; } = null!;
    public ICollection<JobApplication> Applications { get; set; } = [];
}
