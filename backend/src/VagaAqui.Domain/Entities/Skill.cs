namespace VagaAqui.Domain.Entities;

public class Skill
{
    public int Id { get; set; }
    public string Name { get; set; } = null!;
    /// <summary>Nome em minúsculas e sem espaços extras, usado para evitar habilidades duplicadas.</summary>
    public string NormalizedName { get; set; } = null!;

    public ICollection<CandidateSkill> Candidates { get; set; } = [];
}
