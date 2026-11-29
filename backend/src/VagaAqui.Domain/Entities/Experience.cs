namespace VagaAqui.Domain.Entities;

public class Experience
{
    public int Id { get; set; }
    public int CandidateId { get; set; }
    public string CompanyName { get; set; } = null!;
    public string Position { get; set; } = null!;
    public DateOnly StartDate { get; set; }
    /// <summary>Nulo quando é o emprego atual.</summary>
    public DateOnly? EndDate { get; set; }
    public string? Description { get; set; }

    public Candidate Candidate { get; set; } = null!;
}
