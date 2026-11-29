using System.Buffers.Text;
using System.Security.Cryptography;
using System.Text;

namespace VagaAqui.Application.Auth;

/// <summary>Geração de tokens aleatórios de uso único e do hash armazenado no banco.</summary>
public static class SecureTokens
{
    /// <summary>256 bits aleatórios em Base64Url (seguro para URLs).</summary>
    public static string Generate() => Base64Url.EncodeToString(RandomNumberGenerator.GetBytes(32));

    /// <summary>SHA-256 em hexadecimal minúsculo (64 caracteres). Só o hash é persistido.</summary>
    public static string Hash(string token) =>
        Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
}
