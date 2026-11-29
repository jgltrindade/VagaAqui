using VagaAqui.Domain.Common;

namespace VagaAqui.Domain.Entities;

/// <summary>Perfil profissional do candidato. O e-mail pertence ao <see cref="User"/>.</summary>
public class Candidate : IAuditable
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public string FullName { get; set; } = null!;
    public string? Phone { get; set; }
    public string? City { get; set; }
    public string? State { get; set; }
    public string? ProfessionalSummary { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public User User { get; set; } = null!;
    public ICollection<Experience> Experiences { get; set; } = [];
    public ICollection<Education> Educations { get; set; } = [];
    public ICollection<CandidateSkill> Skills { get; set; } = [];
    public ICollection<Resume> Resumes { get; set; } = [];
    public ICollection<JobApplication> Applications { get; set; } = [];
    public ICollection<Favorite> Favorites { get; set; } = [];
}
