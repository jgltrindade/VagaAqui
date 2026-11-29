using VagaAqui.Domain.Common;

namespace VagaAqui.Domain.Entities;

/// <summary>Dados empresariais. O e-mail de acesso e contato pertence ao <see cref="User"/>.</summary>
public class Company : IAuditable
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public string LegalName { get; set; } = null!;
    public string TradeName { get; set; } = null!;
    /// <summary>Somente dígitos (14). Opcional.</summary>
    public string? Cnpj { get; set; }
    public string? Description { get; set; }
    public string? LogoFileName { get; set; }
    public string? Website { get; set; }
    public string? Phone { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public User User { get; set; } = null!;
    public ICollection<Establishment> Establishments { get; set; } = [];
    public ICollection<Job> Jobs { get; set; } = [];
}
