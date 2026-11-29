using System.Net.Http.Json;
using VagaAqui.Application.Auth;
using VagaAqui.Application.Companies;
using VagaAqui.Application.Jobs;

namespace VagaAqui.IntegrationTests.Infrastructure;

/// <summary>Empresa autenticada com cliente HTTP pronto, para montar cenários de teste.</summary>
public sealed record CompanyContext(HttpClient Client, AuthResponse Auth);

public static class CompanyTestData
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    public static async Task<CompanyContext> NewCompanyAsync(this VagaAquiApiFactory factory)
    {
        var auth = await factory.CreateClient().RegisterCompanyAsync();
        return new CompanyContext(factory.CreateClient().WithBearer(auth.AccessToken), auth);
    }

    public static object EstablishmentBody(string name = "Loja Centro", double? latitude = -27.5966, double? longitude = -48.5499,
        string street = "Rua Felipe Schmidt") => new
    {
        name,
        zipCode = "88010-001",
        street,
        number = "300",
        complement = (string?)null,
        neighborhood = "Centro",
        city = "Florianópolis",
        state = "SC",
        latitude,
        longitude,
    };

    public static async Task<EstablishmentResponse> CreateEstablishmentAsync(this CompanyContext company, object? body = null)
    {
        var response = await company.Client.PostAsJsonAsync("/api/companies/establishments", body ?? EstablishmentBody(), ApiTestClient.Json, Ct);
        response.EnsureSuccessStatusCode();
        return await response.ReadAsAsync<EstablishmentResponse>();
    }

    public static Dictionary<string, object?> JobBody(int establishmentId, DateOnly? deadline = null) => new()
    {
        ["title"] = "Atendente de loja",
        ["description"] = "Atendimento ao cliente.",
        ["responsibilities"] = "Atender clientes e organizar a loja.",
        ["requirements"] = "Ensino médio completo.",
        ["desirableRequirements"] = null,
        ["salaryMin"] = 1800m,
        ["salaryMax"] = 2200m,
        ["contractType"] = "Clt",
        ["workSchedule"] = "44h semanais",
        ["benefits"] = "Vale-transporte",
        ["experienceLevel"] = "NoExperience",
        ["categoryId"] = 2,
        ["establishmentId"] = establishmentId,
        ["applicationDeadline"] = (deadline ?? DateOnly.FromDateTime(DateTime.UtcNow).AddDays(30)).ToString("yyyy-MM-dd"),
    };

    public static async Task<JobDetailsResponse> CreateJobAsync(this CompanyContext company, int establishmentId, Dictionary<string, object?>? body = null)
    {
        var response = await company.Client.PostAsJsonAsync("/api/jobs", body ?? JobBody(establishmentId), ApiTestClient.Json, Ct);
        response.EnsureSuccessStatusCode();
        return await response.ReadAsAsync<JobDetailsResponse>();
    }

    public static Task<HttpResponseMessage> ChangeStatusAsync(this CompanyContext company, int jobId, string status) =>
        company.Client.PatchAsJsonAsync($"/api/jobs/{jobId}/status", new { status }, ApiTestClient.Json, Ct);

    public static async Task<JobDetailsResponse> CreatePublishedJobAsync(this CompanyContext company)
    {
        var establishment = await company.CreateEstablishmentAsync();
        var job = await company.CreateJobAsync(establishment.Id);
        var response = await company.ChangeStatusAsync(job.Id, "Published");
        response.EnsureSuccessStatusCode();
        return await response.ReadAsAsync<JobDetailsResponse>();
    }
}
