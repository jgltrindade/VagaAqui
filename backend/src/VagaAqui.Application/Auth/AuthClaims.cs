namespace VagaAqui.Application.Auth;

/// <summary>Nomes das claims emitidas no token de acesso (formato JWT padrão, sem mapeamento legado).</summary>
public static class AuthClaims
{
    public const string Subject = "sub";
    public const string Email = "email";
    public const string Role = "role";
    public const string Name = "name";
}
