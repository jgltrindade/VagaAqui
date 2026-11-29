using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using VagaAqui.Application.Auth;
using VagaAqui.Domain.Enums;

namespace VagaAqui.IntegrationTests.Infrastructure;

/// <summary>Atalhos HTTP para os testes: cadastro, login e clientes autenticados.</summary>
public static class ApiTestClient
{
    public const string DefaultPassword = "Senha@Teste123";

    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() },
    };

    public static string UniqueEmail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@teste.dev";

    public static async Task<AuthResponse> RegisterCandidateAsync(this HttpClient client, string? email = null, string password = DefaultPassword)
    {
        var response = await client.PostAsJsonAsync("/api/auth/register", new
        {
            role = "Candidate",
            email = email ?? UniqueEmail("candidato"),
            password,
            fullName = "Candidata de Teste",
        }, Json, TestContext.Current.CancellationToken);
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<AuthResponse>(Json, TestContext.Current.CancellationToken))!;
    }

    public static async Task<AuthResponse> RegisterCompanyAsync(this HttpClient client, string? email = null, string password = DefaultPassword)
    {
        var response = await client.PostAsJsonAsync("/api/auth/register", new
        {
            role = "Company",
            email = email ?? UniqueEmail("empresa"),
            password,
            legalName = "Empresa de Teste Ltda",
            tradeName = "Empresa Teste",
        }, Json, TestContext.Current.CancellationToken);
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<AuthResponse>(Json, TestContext.Current.CancellationToken))!;
    }

    public static Task<HttpResponseMessage> LoginAsync(this HttpClient client, string email, string password) =>
        client.PostAsJsonAsync("/api/auth/login", new { email, password }, Json, TestContext.Current.CancellationToken);

    public static HttpClient WithBearer(this HttpClient client, string token)
    {
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    public static async Task<T> ReadAsAsync<T>(this HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<T>(Json, TestContext.Current.CancellationToken))!;

    public static UserRole ParseRole(string role) => Enum.Parse<UserRole>(role);
}
