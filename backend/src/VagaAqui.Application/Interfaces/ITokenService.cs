using VagaAqui.Domain.Entities;

namespace VagaAqui.Application.Interfaces;

public sealed record AccessToken(string Token, DateTime ExpiresAt);

/// <summary>Emissão de tokens de acesso (JWT).</summary>
public interface ITokenService
{
    AccessToken CreateAccessToken(User user, string displayName);
}
