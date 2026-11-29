using VagaAqui.Domain.Common;
using VagaAqui.Domain.Enums;

namespace VagaAqui.Domain.Entities;

/// <summary>Identidade e credenciais. Os dados de perfil ficam em <see cref="Candidate"/> ou <see cref="Company"/>.</summary>
public class User : IAuditable
{
    public int Id { get; set; }
    public string Email { get; set; } = null!;
    public string PasswordHash { get; set; } = null!;
    public UserRole Role { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime? LastLoginAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public Candidate? Candidate { get; set; }
    public Company? Company { get; set; }
    public ICollection<PasswordResetToken> PasswordResetTokens { get; set; } = [];
}
