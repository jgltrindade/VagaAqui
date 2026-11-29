using System.Net;
using System.Text;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using VagaAqui.Application.Candidates;
using VagaAqui.Application.Companies;
using VagaAqui.IntegrationTests.Infrastructure;

namespace VagaAqui.IntegrationTests.Auth;

/// <summary>Permissões verificadas na API (nunca apenas no frontend).</summary>
public sealed class AuthorizationTests(VagaAquiApiFactory factory) : IntegrationTestBase(factory)
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    [Theory]
    [InlineData("/api/candidates/me")]
    [InlineData("/api/companies/me")]
    public async Task Protected_endpoints_require_token(string url)
    {
        var response = await CreateClient().GetAsync(url, Ct);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Candidate_can_read_own_profile_but_not_company_endpoints()
    {
        var auth = await CreateClient().RegisterCandidateAsync();
        var client = CreateClient().WithBearer(auth.AccessToken);

        var own = await client.GetAsync("/api/candidates/me", Ct);
        var company = await client.GetAsync("/api/companies/me", Ct);

        Assert.Equal(HttpStatusCode.OK, own.StatusCode);
        var profile = await own.ReadAsAsync<CandidateProfileResponse>();
        Assert.Equal(auth.User.Email, profile.Email);
        Assert.Equal(HttpStatusCode.Forbidden, company.StatusCode);
    }

    [Fact]
    public async Task Company_can_read_own_profile_but_not_candidate_endpoints()
    {
        var auth = await CreateClient().RegisterCompanyAsync();
        var client = CreateClient().WithBearer(auth.AccessToken);

        var own = await client.GetAsync("/api/companies/me", Ct);
        var candidate = await client.GetAsync("/api/candidates/me", Ct);

        Assert.Equal(HttpStatusCode.OK, own.StatusCode);
        var profile = await own.ReadAsAsync<CompanyProfileResponse>();
        Assert.Equal("Empresa Teste", profile.TradeName);
        Assert.Equal(HttpStatusCode.Forbidden, candidate.StatusCode);
    }

    [Fact]
    public async Task Token_with_tampered_payload_is_rejected()
    {
        var auth = await CreateClient().RegisterCandidateAsync();
        var parts = auth.AccessToken.Split('.');
        // Troca o perfil no payload mantendo a assinatura original.
        var payload = Encoding.UTF8.GetString(Base64UrlEncoder.DecodeBytes(parts[1])).Replace("\"Candidate\"", "\"Company\"");
        var tampered = $"{parts[0]}.{Base64UrlEncoder.Encode(payload)}.{parts[2]}";

        var response = await CreateClient().WithBearer(tampered).GetAsync("/api/companies/me", Ct);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Expired_token_is_rejected()
    {
        var auth = await CreateClient().RegisterCandidateAsync();
        var expired = CreateToken(auth.User.Id, "Candidate", VagaAquiApiFactory.JwtSigningKey, expiresAt: DateTime.UtcNow.AddMinutes(-5));

        var response = await CreateClient().WithBearer(expired).GetAsync("/api/candidates/me", Ct);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Token_signed_with_another_key_is_rejected()
    {
        var auth = await CreateClient().RegisterCandidateAsync();
        var forged = CreateToken(auth.User.Id, "Candidate", "outra-chave-secreta-com-mais-de-32-caracteres!!", DateTime.UtcNow.AddMinutes(30));

        var response = await CreateClient().WithBearer(forged).GetAsync("/api/candidates/me", Ct);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    private static string CreateToken(int userId, string role, string key, DateTime expiresAt)
    {
        var issuedAt = expiresAt.AddMinutes(-60);
        return new JsonWebTokenHandler { SetDefaultTimesOnTokenCreation = false }.CreateToken(new SecurityTokenDescriptor
        {
            Issuer = VagaAquiApiFactory.JwtIssuer,
            Audience = VagaAquiApiFactory.JwtAudience,
            IssuedAt = issuedAt,
            NotBefore = issuedAt,
            Expires = expiresAt,
            Claims = new Dictionary<string, object> { ["sub"] = userId.ToString(), ["role"] = role },
            SigningCredentials = new SigningCredentials(
                new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key)), SecurityAlgorithms.HmacSha256),
        });
    }
}
