using Microsoft.AspNetCore.Identity;
using VagaAqui.Domain.Entities;
using IAppPasswordHasher = VagaAqui.Application.Interfaces.IPasswordHasher;
using PasswordCheckResult = VagaAqui.Application.Interfaces.PasswordCheckResult;

namespace VagaAqui.Infrastructure.Security;

/// <summary>
/// Adaptador para o <see cref="PasswordHasher{TUser}"/> do ASP.NET Core Identity:
/// PBKDF2 com HMAC-SHA512, salt aleatório de 128 bits e 100.000 iterações (formato V3),
/// sem adotar o restante do Identity.
/// </summary>
internal sealed class IdentityPasswordHasher : IAppPasswordHasher
{
    private static readonly User Subject = new();
    private readonly PasswordHasher<User> _hasher = new();

    public string Hash(string password) => _hasher.HashPassword(Subject, password);

    public PasswordCheckResult Verify(string passwordHash, string providedPassword)
    {
        try
        {
            return _hasher.VerifyHashedPassword(Subject, passwordHash, providedPassword) switch
            {
                PasswordVerificationResult.Success => PasswordCheckResult.Success,
                PasswordVerificationResult.SuccessRehashNeeded => PasswordCheckResult.SuccessRehashNeeded,
                _ => PasswordCheckResult.Failed,
            };
        }
        catch (FormatException)
        {
            // Hash armazenado em formato inválido: tratado como senha incorreta.
            return PasswordCheckResult.Failed;
        }
    }
}
