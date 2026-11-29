namespace VagaAqui.Domain.Entities;

public class Favorite
{
    public int CandidateId { get; set; }
    public int JobId { get; set; }
    public DateTime CreatedAt { get; set; }

    public Candidate Candidate { get; set; } = null!;
    public Job Job { get; set; } = null!;
}
