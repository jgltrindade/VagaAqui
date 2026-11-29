using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VagaAqui.Application.Auth;
using VagaAqui.IntegrationTests.Infrastructure;

namespace VagaAqui.IntegrationTests.Auth;

public sealed class PasswordResetTests(VagaAquiApiFactory factory) : IntegrationTestBase(factory)
{
    private const string NewPassword = "NovaSenha2026";
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Full_reset_flow_changes_password_and_token_is_single_use()
    {
        var email = ApiTestClient.UniqueEmail("reset");
        var client = CreateClient();
        await client.RegisterCandidateAsync(email);

        var forgot = await ForgotAsync(client, email);
        Assert.Equal(HttpStatusCode.Accepted, forgot.StatusCode);

        var token = Factory.Emails.LastResetTokenFor(email);
        Assert.NotNull(token);
        Assert.Contains($"{VagaAquiApiFactory.FrontendBaseUrl}/redefinir-senha?token=", Factory.Emails.SentTo(email).Last().TextBody);

        var reset = await ResetAsync(client, token, NewPassword);
        Assert.Equal(HttpStatusCode.NoContent, reset.StatusCode);

        Assert.Equal(HttpStatusCode.OK, (await client.LoginAsync(email, NewPassword)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.LoginAsync(email, ApiTestClient.DefaultPassword)).StatusCode);

        var reuse = await ResetAsync(client, token, "OutraSenha2027");
        Assert.Equal(HttpStatusCode.BadRequest, reuse.StatusCode);
        var problem = await reuse.ReadAsAsync<ValidationProblemDetails>();
        Assert.Contains("Token", problem.Errors.Keys);
    }

    [Fact]
    public async Task Only_token_hash_is_persisted()
    {
        var email = ApiTestClient.UniqueEmail("hash-token");
        var client = CreateClient();
        var auth = await client.RegisterCandidateAsync(email);
        await ForgotAsync(client, email);
        var token = Factory.Emails.LastResetTokenFor(email)!;

        var stored = await WithDbAsync(db => db.PasswordResetTokens.Where(t => t.UserId == auth.User.Id).Select(t => t.TokenHash).ToListAsync(Ct));

        Assert.Single(stored);
        Assert.NotEqual(token, stored[0]);
        Assert.Equal(SecureTokens.Hash(token), stored[0]);
    }

    [Fact]
    public async Task New_request_revokes_previous_link()
    {
        var email = ApiTestClient.UniqueEmail("revoga");
        var client = CreateClient();
        await client.RegisterCompanyAsync(email);

        await ForgotAsync(client, email);
        var firstToken = Factory.Emails.LastResetTokenFor(email)!;
        await ForgotAsync(client, email);
        var secondToken = Factory.Emails.LastResetTokenFor(email)!;

        Assert.Equal(HttpStatusCode.BadRequest, (await ResetAsync(client, firstToken, NewPassword)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await ResetAsync(client, secondToken, NewPassword)).StatusCode);
    }

    [Fact]
    public async Task Expired_token_is_rejected()
    {
        var email = ApiTestClient.UniqueEmail("expirado");
        var client = CreateClient();
        var auth = await client.RegisterCandidateAsync(email);
        await ForgotAsync(client, email);
        var token = Factory.Emails.LastResetTokenFor(email)!;

        await WithDbAsync(async db =>
        {
            var stored = await db.PasswordResetTokens.SingleAsync(t => t.UserId == auth.User.Id, Ct);
            stored.ExpiresAt = DateTime.UtcNow.AddMinutes(-1);
            await db.SaveChangesAsync(Ct);
        });

        Assert.Equal(HttpStatusCode.BadRequest, (await ResetAsync(client, token, NewPassword)).StatusCode);
    }

    [Fact]
    public async Task Unknown_email_gets_same_response_and_no_email_is_sent()
    {
        var email = ApiTestClient.UniqueEmail("nao-cadastrado");

        var response = await ForgotAsync(CreateClient(), email);

        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        Assert.Empty(Factory.Emails.SentTo(email));
    }

    [Fact]
    public async Task Reset_enforces_password_policy()
    {
        var email = ApiTestClient.UniqueEmail("politica");
        var client = CreateClient();
        await client.RegisterCandidateAsync(email);
        await ForgotAsync(client, email);

        var response = await ResetAsync(client, Factory.Emails.LastResetTokenFor(email)!, "12345678");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.ReadAsAsync<ValidationProblemDetails>();
        Assert.Contains("NewPassword", problem.Errors.Keys);
    }

    private static Task<HttpResponseMessage> ForgotAsync(HttpClient client, string email) =>
        client.PostAsJsonAsync("/api/auth/forgot-password", new { email }, ApiTestClient.Json, Ct);

    private static Task<HttpResponseMessage> ResetAsync(HttpClient client, string token, string newPassword) =>
        client.PostAsJsonAsync("/api/auth/reset-password", new { token, newPassword }, ApiTestClient.Json, Ct);
}
