namespace VagaAqui.Domain.Entities;

/// <summary>Token de uso único para redefinição de senha. Somente o hash (SHA-256) é persistido.</summary>
public class PasswordResetToken
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public string TokenHash { get; set; } = null!;
    public DateTime ExpiresAt { get; set; }
    public DateTime? UsedAt { get; set; }
    public DateTime CreatedAt { get; set; }

    public User User { get; set; } = null!;
}
