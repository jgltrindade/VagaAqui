using VagaAqui.Domain.Common;
using VagaAqui.Domain.Enums;

namespace VagaAqui.Domain.Entities;

/// <summary>
/// Oportunidade de emprego presencial. Não existe modalidade remota ou híbrida:
/// toda vaga está vinculada a um <see cref="Establishment"/> físico.
/// </summary>
public class Job : IAuditable
{
    public int Id { get; set; }
    public int CompanyId { get; set; }
    public int EstablishmentId { get; set; }
    public int CategoryId { get; set; }
    public string Title { get; set; } = null!;
    public string Description { get; set; } = null!;
    public string Responsibilities { get; set; } = null!;
    public string Requirements { get; set; } = null!;
    public string? DesirableRequirements { get; set; }
    public decimal? SalaryMin { get; set; }
    public decimal? SalaryMax { get; set; }
    public ContractType ContractType { get; set; }
    /// <summary>Jornada de trabalho (ex.: "44h semanais, segunda a sexta, 8h às 17h").</summary>
    public string WorkSchedule { get; set; } = null!;
    public string? Benefits { get; set; }
    public ExperienceLevel ExperienceLevel { get; set; }
    public JobStatus Status { get; set; } = JobStatus.Draft;
    /// <summary>Preenchida na primeira publicação.</summary>
    public DateTime? PublishedAt { get; set; }
    /// <summary>Último dia para candidatura (inclusive), no fuso de Brasília.</summary>
    public DateOnly ApplicationDeadline { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public Company Company { get; set; } = null!;
    public Establishment Establishment { get; set; } = null!;
    public Category Category { get; set; } = null!;
    public ICollection<JobApplication> Applications { get; set; } = [];
    public ICollection<Favorite> Favorites { get; set; } = [];
}
