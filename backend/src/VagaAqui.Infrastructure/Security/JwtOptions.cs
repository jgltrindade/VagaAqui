using System.ComponentModel.DataAnnotations;
using System.Text;
using Microsoft.IdentityModel.Tokens;

namespace VagaAqui.Infrastructure.Security;

/// <summary>Configuração do token de acesso. A chave de assinatura nunca fica no código-fonte.</summary>
public sealed class JwtOptions
{
    public const string SectionName = "Jwt";

    [Required(ErrorMessage = "Configure Jwt:Issuer.")]
    public string Issuer { get; set; } = string.Empty;

    [Required(ErrorMessage = "Configure Jwt:Audience.")]
    public string Audience { get; set; } = string.Empty;

    /// <summary>Chave HMAC-SHA256 com pelo menos 32 caracteres (256 bits). Definida via user-secrets ou variável de ambiente.</summary>
    [Required(ErrorMessage = "Configure Jwt:SigningKey (user-secrets ou variável de ambiente Jwt__SigningKey).")]
    [MinLength(32, ErrorMessage = "Jwt:SigningKey deve ter pelo menos 32 caracteres.")]
    public string SigningKey { get; set; } = string.Empty;

    [Range(5, 1440, ErrorMessage = "Jwt:ExpirationMinutes deve estar entre 5 e 1440.")]
    public int ExpirationMinutes { get; set; } = 60;

    public SymmetricSecurityKey CreateSigningKey() => new(Encoding.UTF8.GetBytes(SigningKey));
}
