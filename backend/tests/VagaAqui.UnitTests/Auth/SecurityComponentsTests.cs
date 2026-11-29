using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using VagaAqui.Application.Auth;
using VagaAqui.Application.Interfaces;
using VagaAqui.Domain.Entities;
using VagaAqui.Domain.Enums;
using VagaAqui.Infrastructure.Security;

namespace VagaAqui.UnitTests.Auth;

public sealed class PasswordPolicyTests
{
    [Theory]
    [InlineData("Senha123", true)]
    [InlineData("abcdefg1", true)]
    [InlineData("curta1", false)]           // < 8 caracteres
    [InlineData("SomenteLetras", false)]    // sem número
    [InlineData("1234567890", false)]       // sem letra
    [InlineData("", false)]
    [InlineData(null, false)]
    public void Requires_length_letter_and_digit(string? password, bool expected)
    {
        Assert.Equal(expected, PasswordPolicy.IsSatisfiedBy(password));
    }

    [Fact]
    public void Rejects_passwords_longer_than_max_length()
    {
        Assert.False(PasswordPolicy.IsSatisfiedBy(new string('a', 128) + "1"));
    }
}

public sealed class IdentityPasswordHasherTests
{
    private readonly IdentityPasswordHasher _hasher = new();

    [Fact]
    public void Hash_is_salted_and_verifiable()
    {
        var first = _hasher.Hash("Senha123");
        var second = _hasher.Hash("Senha123");

        Assert.NotEqual(first, second);
        Assert.Equal(PasswordCheckResult.Success, _hasher.Verify(first, "Senha123"));
        Assert.Equal(PasswordCheckResult.Failed, _hasher.Verify(first, "senha123"));
    }

    [Fact]
    public void Malformed_hash_fails_instead_of_throwing()
    {
        Assert.Equal(PasswordCheckResult.Failed, _hasher.Verify("nao-e-um-hash", "Senha123"));
    }
}

public sealed class SecureTokensTests
{
    [Fact]
    public void Generated_tokens_are_unique_url_safe_and_256_bits()
    {
        var tokens = Enumerable.Range(0, 100).Select(_ => SecureTokens.Generate()).ToList();

        Assert.Equal(100, tokens.Distinct().Count());
        Assert.All(tokens, t =>
        {
            Assert.Equal(43, t.Length); // 32 bytes em Base64Url sem padding
            Assert.Matches("^[A-Za-z0-9_-]+$", t);
        });
    }

    [Fact]
    public void Hash_is_deterministic_sha256_hex()
    {
        Assert.Equal(SecureTokens.Hash("abc"), SecureTokens.Hash("abc"));
        Assert.Equal("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", SecureTokens.Hash("abc"));
    }
}

public sealed class JwtTokenServiceTests
{
    private static readonly DateTimeOffset Now = new(2026, 11, 28, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void Token_contains_identity_claims_and_configured_expiration()
    {
        var options = Options.Create(new JwtOptions
        {
            Issuer = "issuer", Audience = "audience", SigningKey = new string('k', 48), ExpirationMinutes = 45,
        });
        var service = new JwtTokenService(options, new FixedTimeProvider(Now));
        var user = new User { Id = 42, Email = "ana@teste.dev", Role = UserRole.Company };

        var token = service.CreateAccessToken(user, "Padaria da Ana");
        var jwt = new JsonWebToken(token.Token);

        Assert.Equal(Now.UtcDateTime.AddMinutes(45), token.ExpiresAt);
        Assert.Equal("42", jwt.Subject);
        Assert.Equal("Company", jwt.GetClaim(AuthClaims.Role).Value);
        Assert.Equal("Padaria da Ana", jwt.GetClaim(AuthClaims.Name).Value);
        Assert.Equal("issuer", jwt.Issuer);
        Assert.Equal("HS256", jwt.Alg);
        Assert.DoesNotContain(jwt.Claims, c => c.Value.Contains("PasswordHash"));
    }

    private sealed class FixedTimeProvider(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }
}
