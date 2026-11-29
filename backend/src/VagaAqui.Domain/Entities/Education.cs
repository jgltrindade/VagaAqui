using VagaAqui.Domain.Enums;

namespace VagaAqui.Domain.Entities;

public class Education
{
    public int Id { get; set; }
    public int CandidateId { get; set; }
    public string Institution { get; set; } = null!;
    public string Course { get; set; } = null!;
    public EducationLevel Level { get; set; }
    public DateOnly StartDate { get; set; }
    /// <summary>Nulo quando a formação está em andamento.</summary>
    public DateOnly? EndDate { get; set; }

    public Candidate Candidate { get; set; } = null!;
}
