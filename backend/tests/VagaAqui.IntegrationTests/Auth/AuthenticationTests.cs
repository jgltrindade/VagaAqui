using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VagaAqui.Application.Auth;
using VagaAqui.Domain.Enums;
using VagaAqui.IntegrationTests.Infrastructure;

namespace VagaAqui.IntegrationTests.Auth;

public sealed class AuthenticationTests(VagaAquiApiFactory factory) : IntegrationTestBase(factory)
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Register_candidate_returns_token_and_creates_profile()
    {
        var email = ApiTestClient.UniqueEmail("Candidato");

        var auth = await CreateClient().RegisterCandidateAsync(email);

        Assert.False(string.IsNullOrWhiteSpace(auth.AccessToken));
        Assert.True(auth.ExpiresAt > DateTime.UtcNow.AddMinutes(30));
        Assert.Equal(UserRole.Candidate, auth.User.Role);
        Assert.Equal(email.ToLowerInvariant(), auth.User.Email); // e-mail normalizado
        Assert.Equal("Candidata de Teste", auth.User.DisplayName);

        var candidate = await WithDbAsync(db => db.Candidates.Include(c => c.User).SingleAsync(c => c.UserId == auth.User.Id, Ct));
        Assert.Equal("Candidata de Teste", candidate.FullName);
    }

    [Fact]
    public async Task Register_company_creates_company_profile()
    {
        var auth = await CreateClient().RegisterCompanyAsync();

        Assert.Equal(UserRole.Company, auth.User.Role);
        Assert.Equal("Empresa Teste", auth.User.DisplayName);
        Assert.True(await WithDbAsync(db => db.Companies.AnyAsync(c => c.UserId == auth.User.Id, Ct)));
        Assert.False(await WithDbAsync(db => db.Candidates.AnyAsync(c => c.UserId == auth.User.Id, Ct)));
    }

    [Fact]
    public async Task Password_is_stored_as_salted_hash_never_in_plain_text()
    {
        var first = await CreateClient().RegisterCandidateAsync();
        var second = await CreateClient().RegisterCandidateAsync();

        var hashes = await WithDbAsync(db => db.Users
            .Where(u => u.Id == first.User.Id || u.Id == second.User.Id)
            .Select(u => u.PasswordHash)
            .ToListAsync(Ct));

        Assert.All(hashes, hash =>
        {
            Assert.DoesNotContain(ApiTestClient.DefaultPassword, hash);
            Assert.StartsWith("AQAAAA", hash); // formato V3 do PasswordHasher (PBKDF2)
        });
        Assert.NotEqual(hashes[0], hashes[1]); // mesma senha, salts diferentes
    }

    [Fact]
    public async Task Register_rejects_duplicate_email_ignoring_case()
    {
        var email = ApiTestClient.UniqueEmail("duplicado");
        var client = CreateClient();
        await client.RegisterCandidateAsync(email);

        var response = await client.PostAsJsonAsync("/api/auth/register", new
        {
            role = "Company", email = email.ToUpperInvariant(), password = ApiTestClient.DefaultPassword,
            legalName = "Outra Ltda", tradeName = "Outra",
        }, ApiTestClient.Json, Ct);

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    [Theory]
    [InlineData("Candidate", "fraca", "Fulano", null, "Password")]
    [InlineData("Candidate", "SomenteLetras", "Fulano", null, "Password")]
    [InlineData("Candidate", "Senha12345", null, null, "FullName")]
    [InlineData("Company", "Senha12345", null, null, "LegalName")]
    [InlineData("Company", "Senha12345", null, "Razão Ltda", "TradeName")]
    public async Task Register_validates_input_per_role(string role, string password, string? fullName, string? legalName, string expectedField)
    {
        var response = await CreateClient().PostAsJsonAsync("/api/auth/register", new
        {
            role, email = ApiTestClient.UniqueEmail("invalido"), password, fullName, legalName,
        }, ApiTestClient.Json, Ct);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.ReadAsAsync<ValidationProblemDetails>();
        Assert.Contains(expectedField, problem.Errors.Keys);
    }

    [Fact]
    public async Task Login_succeeds_with_valid_credentials_and_any_email_case()
    {
        var email = ApiTestClient.UniqueEmail("login");
        var client = CreateClient();
        var registered = await client.RegisterCompanyAsync(email);

        var response = await client.LoginAsync($"  {email.ToUpperInvariant()} ", ApiTestClient.DefaultPassword);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var auth = await response.ReadAsAsync<AuthResponse>();
        Assert.Equal(registered.User.Id, auth.User.Id);
        Assert.Equal(UserRole.Company, auth.User.Role);
    }

    [Fact]
    public async Task Login_returns_same_401_for_wrong_password_and_unknown_email()
    {
        var email = ApiTestClient.UniqueEmail("senha-errada");
        var client = CreateClient();
        await client.RegisterCandidateAsync(email);

        var wrongPassword = await client.LoginAsync(email, "SenhaErrada999");
        var unknownEmail = await client.LoginAsync(ApiTestClient.UniqueEmail("inexistente"), ApiTestClient.DefaultPassword);

        Assert.Equal(HttpStatusCode.Unauthorized, wrongPassword.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, unknownEmail.StatusCode);
        var first = await wrongPassword.ReadAsAsync<ProblemDetails>();
        var second = await unknownEmail.ReadAsAsync<ProblemDetails>();
        Assert.Equal(first.Detail, second.Detail); // não revela se o e-mail existe
    }

    [Fact]
    public async Task Login_is_rate_limited_per_client()
    {
        await using var limitedFactory = Factory.WithWebHostBuilder(builder =>
            builder.UseSetting("RateLimiting:AuthPermitLimit", "2"));
        var client = limitedFactory.CreateClient();
        var email = ApiTestClient.UniqueEmail("limite");

        var statuses = new List<HttpStatusCode>();
        for (var i = 0; i < 3; i++)
        {
            statuses.Add((await client.LoginAsync(email, "SenhaErrada999")).StatusCode);
        }

        Assert.Equal([HttpStatusCode.Unauthorized, HttpStatusCode.Unauthorized, HttpStatusCode.TooManyRequests], statuses);
    }
}
