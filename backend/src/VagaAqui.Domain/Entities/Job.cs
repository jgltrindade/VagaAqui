using VagaAqui.Domain.Common;
using VagaAqui.Domain.Enums;
using VagaAqui.Domain.Exceptions;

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

    /// <summary>Prazo de candidatura encerrado (o último dia ainda é válido).</summary>
    public bool IsExpired(DateOnly today) => ApplicationDeadline < today;

    /// <summary>RN04: somente vagas publicadas e dentro do prazo aparecem para o público.</summary>
    public bool IsPubliclyVisible(DateOnly today) => Status == JobStatus.Published && !IsExpired(today);

    public bool CanBeEdited => Status != JobStatus.Closed;

    /// <summary>
    /// Valida a faixa salarial. Chamado na criação, na edição e na publicação.
    /// </summary>
    public void EnsureValidSalaryRange()
    {
        if (SalaryMin is < 0 || SalaryMax is < 0)
        {
            throw new DomainException("O salário não pode ser negativo.");
        }

        if (SalaryMin is not null && SalaryMax is not null && SalaryMin > SalaryMax)
        {
            throw new DomainException("O salário mínimo não pode ser maior que o salário máximo.");
        }
    }

    /// <summary>
    /// Regras para uma vaga estar publicada: prazo vigente, faixa salarial válida e
    /// estabelecimento com coordenadas válidas (RN02, RN03). Exige <see cref="Establishment"/> carregado.
    /// </summary>
    public void EnsureCanBePublished(DateOnly today)
    {
        if (Establishment is null)
        {
            throw new InvalidOperationException("O estabelecimento da vaga precisa estar carregado para validar a publicação.");
        }

        if (!Establishment.HasValidCoordinates)
        {
            throw new DomainException(
                "O estabelecimento da vaga não possui localização válida. Atualize o endereço no mapa antes de publicar.");
        }

        if (IsExpired(today))
        {
            throw new DomainException("A data limite para candidatura já passou. Defina um novo prazo para publicar a vaga.");
        }

        EnsureValidSalaryRange();
    }

    /// <summary>
    /// Transições permitidas: Rascunho → Publicada; Publicada ⇄ Pausada;
    /// Rascunho/Publicada/Pausada → Encerrada. Encerrada é definitivo.
    /// </summary>
    public void ChangeStatus(JobStatus target, DateOnly today, DateTime utcNow)
    {
        if (target == Status)
        {
            throw new DomainException($"A vaga já está com o status {StatusLabel(target)}.");
        }

        if (Status == JobStatus.Closed)
        {
            throw new DomainException("Vagas encerradas não podem ser reabertas. Crie uma nova vaga.");
        }

        switch (target)
        {
            case JobStatus.Published:
                EnsureCanBePublished(today);
                PublishedAt ??= utcNow;
                break;
            case JobStatus.Paused when Status != JobStatus.Published:
                throw new DomainException("Somente vagas publicadas podem ser pausadas.");
            case JobStatus.Draft:
                throw new DomainException("Uma vaga não pode voltar a ser rascunho.");
        }

        Status = target;
    }

    private static string StatusLabel(JobStatus status) => status switch
    {
        JobStatus.Draft => "rascunho",
        JobStatus.Published => "publicada",
        JobStatus.Paused => "pausada",
        JobStatus.Closed => "encerrada",
        _ => status.ToString(),
    };
}
