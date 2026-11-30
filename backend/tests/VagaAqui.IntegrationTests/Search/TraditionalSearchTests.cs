using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using VagaAqui.Application.Common;
using VagaAqui.Application.Jobs;
using VagaAqui.IntegrationTests.Infrastructure;

namespace VagaAqui.IntegrationTests.Search;

/// <summary>Busca tradicional. Cada teste isola seus dados com um token único no título ou na cidade.</summary>
public sealed class TraditionalSearchTests(VagaAquiApiFactory factory) : IntegrationTestBase(factory)
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private static string Token() => Guid.NewGuid().ToString("N")[..10];

    private static async Task<int> PublishAsync(CompanyContext company, int establishmentId, Action<Dictionary<string, object?>> customize)
    {
        var body = CompanyTestData.JobBody(establishmentId);
        customize(body);
        var job = await company.CreateJobAsync(establishmentId, body);
        (await company.ChangeStatusAsync(job.Id, "Published")).EnsureSuccessStatusCode();
        return job.Id;
    }

    private Task<PagedResult<JobSummary>?> SearchAsync(string query) =>
        CreateClient().GetFromJsonAsync<PagedResult<JobSummary>>($"/api/jobs?{query}", ApiTestClient.Json, Ct);

    [Fact]
    public async Task Keyword_ignores_accents_and_case_and_matches_company_and_description()
    {
        var token = Token();
        var company = await Factory.NewCompanyAsync();
        var establishmentId = (await company.CreateEstablishmentAsync()).Id;
        var byTitle = await PublishAsync(company, establishmentId, b => b["title"] = $"Confeitária Zéfiro {token}");
        var byDescription = await PublishAsync(company, establishmentId, b =>
        {
            b["title"] = $"Auxiliar {token}";
            b["description"] = "Apoio na CONFEITARIA zefiro";
        });
        await PublishAsync(company, establishmentId, b => b["title"] = $"Motorista {token}");

        var result = await SearchAsync($"keyword=confeitaria%20zefiro&title={token}");
        var titleOnly = await SearchAsync($"title=confeitaria%20zefiro%20{token}");

        Assert.Equal(new[] { byTitle, byDescription }.Order(), result!.Items.Select(j => j.Id).Order());
        Assert.Equal(2, result.TotalCount);
        Assert.Equal([byTitle], titleOnly!.Items.Select(j => j.Id));
    }

    [Fact]
    public async Task Wildcards_typed_by_the_user_are_treated_as_text()
    {
        var token = Token();
        var company = await Factory.NewCompanyAsync();
        var establishmentId = (await company.CreateEstablishmentAsync()).Id;
        var literal = await PublishAsync(company, establishmentId, b => b["title"] = $"Comissão 100% {token}");
        await PublishAsync(company, establishmentId, b => b["title"] = $"Comissão 1000 {token}");

        var percent = await SearchAsync($"title={token}&keyword=100%25");
        var underscore = await SearchAsync($"title={token}&keyword=_");

        Assert.Equal([literal], percent!.Items.Select(j => j.Id));
        Assert.Empty(underscore!.Items);
    }

    [Fact]
    public async Task Position_based_levels_are_stored_returned_and_filterable()
    {
        var token = Token();
        var company = await Factory.NewCompanyAsync();
        var establishmentId = (await company.CreateEstablishmentAsync()).Id;
        var analyst = await PublishAsync(company, establishmentId, b => { b["title"] = $"Analista fiscal {token}"; b["experienceLevel"] = "Analyst"; });
        var coordinator = await PublishAsync(company, establishmentId, b => { b["title"] = $"Coordenador(a) {token}"; b["experienceLevel"] = "Coordinator"; });
        await PublishAsync(company, establishmentId, b => { b["title"] = $"Vaga júnior {token}"; b["experienceLevel"] = "Junior"; });

        var result = await SearchAsync($"title={token}&experienceLevels=Analyst&experienceLevels=Coordinator");

        Assert.Equal(new[] { analyst, coordinator }.Order(), result!.Items.Select(j => j.Id).Order());
        Assert.Contains(result.Items, j => j.Id == analyst && j.ExperienceLevel == Domain.Enums.ExperienceLevel.Analyst);
    }

    [Fact]
    public async Task Filters_by_city_category_contract_experience_and_salary_range()
    {
        var city = $"Cidade{Token()}";
        var company = await Factory.NewCompanyAsync();
        var establishment = await company.CreateEstablishmentAsync(new
        {
            name = "Unidade", zipCode = "88010001", street = "Rua A", number = "1", neighborhood = "Centro",
            city, state = "SC", latitude = -27.59, longitude = -48.55,
        });
        var match = await PublishAsync(company, establishment.Id, b =>
        {
            b["categoryId"] = 7; b["contractType"] = "Pj"; b["experienceLevel"] = "Senior"; b["salaryMin"] = 6000m; b["salaryMax"] = 8000m;
        });
        await PublishAsync(company, establishment.Id, b => { b["categoryId"] = 7; b["contractType"] = "Clt"; b["experienceLevel"] = "Senior"; });
        await PublishAsync(company, establishment.Id, b => { b["categoryId"] = 3; b["contractType"] = "Pj"; b["experienceLevel"] = "Senior"; });
        await PublishAsync(company, establishment.Id, b =>
        {
            b["categoryId"] = 7; b["contractType"] = "Pj"; b["experienceLevel"] = "Senior"; b["salaryMin"] = 2000m; b["salaryMax"] = 3000m;
        });

        var all = await SearchAsync($"city={city}");
        var filtered = await SearchAsync($"city={city}&categoryId=7&contractTypes=Pj&contractTypes=Temporary&experienceLevels=Senior&salaryFrom=5000&salaryTo=7000");

        Assert.Equal(4, all!.TotalCount);
        Assert.Equal([match], filtered!.Items.Select(j => j.Id));
        Assert.All(all.Items, j => Assert.Equal(city, j.City));
        Assert.All(all.Items, j => Assert.Null(j.DistanceKm));
    }

    [Fact]
    public async Task Filters_by_publication_date_and_orders_most_recent_first()
    {
        var token = Token();
        var company = await Factory.NewCompanyAsync();
        var establishmentId = (await company.CreateEstablishmentAsync()).Id;
        var old = await PublishAsync(company, establishmentId, b => b["title"] = $"Antiga {token}");
        var recent = await PublishAsync(company, establishmentId, b => b["title"] = $"Recente {token}");
        await WithDbAsync(async db =>
        {
            var job = await db.Jobs.SingleAsync(j => j.Id == old, Ct);
            job.PublishedAt = DateTime.UtcNow.AddDays(-20);
            await db.SaveChangesAsync(Ct);
        });

        var all = await SearchAsync($"title={token}");
        var lastWeek = await SearchAsync($"title={token}&publishedWithinDays=7");

        Assert.Equal([recent, old], all!.Items.Select(j => j.Id));
        Assert.Equal([recent], lastWeek!.Items.Select(j => j.Id));
    }

    [Fact]
    public async Task Only_public_jobs_are_listed()
    {
        var token = Token();
        var company = await Factory.NewCompanyAsync();
        var establishmentId = (await company.CreateEstablishmentAsync()).Id;
        var draftBody = CompanyTestData.JobBody(establishmentId);
        draftBody["title"] = $"Rascunho {token}";
        await company.CreateJobAsync(establishmentId, draftBody);
        var published = await PublishAsync(company, establishmentId, b => b["title"] = $"Publicada {token}");

        var result = await SearchAsync($"title={token}");

        Assert.Equal([published], result!.Items.Select(j => j.Id));
    }
}
