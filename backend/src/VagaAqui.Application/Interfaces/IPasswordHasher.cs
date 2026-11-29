namespace VagaAqui.Application.Interfaces;

public enum PasswordCheckResult
{
    Failed,
    Success,
    /// <summary>Senha correta, mas o hash usa parâmetros antigos e deve ser recalculado.</summary>
    SuccessRehashNeeded,
}

/// <summary>Hash de senhas com algoritmo lento e salt (PBKDF2, implementado na Infrastructure).</summary>
public interface IPasswordHasher
{
    string Hash(string password);
    PasswordCheckResult Verify(string passwordHash, string providedPassword);
}
