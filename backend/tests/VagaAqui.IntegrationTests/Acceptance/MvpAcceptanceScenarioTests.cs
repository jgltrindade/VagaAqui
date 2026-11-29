using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using VagaAqui.Application.Applications;
using VagaAqui.Application.Common;
using VagaAqui.Application.Companies;
using VagaAqui.Application.Geocoding;
using VagaAqui.Application.Jobs;
using VagaAqui.Domain.Enums;
using VagaAqui.IntegrationTests.Infrastructure;

namespace VagaAqui.IntegrationTests.Acceptance;

/// <summary>
/// Critério de conclusão do MVP (PROMPT_MVP, seção 15): os 14 passos executados de ponta a ponta
/// pela API, com persistência real no MySQL. A geocodificação usa o provider simulado dos testes.
/// </summary>
public sealed class MvpAcceptanceScenarioTests(VagaAquiApiFactory factory) : IntegrationTestBase(factory)
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Company_publishes_and_candidate_finds_applies_and_follows_the_process()
    {
        // 1. Uma empresa realiza seu cadastro.
        var companyAuth = await CreateClient().RegisterCompanyAsync();
        var company = CreateClient().WithBearer(companyAuth.AccessToken);

        // 2. A empresa cadastra um estabelecimento físico (sem informar coordenadas)...
        var street = $"Rua do Aceite {Guid.NewGuid():N}";
        var establishmentResponse = await company.PostAsJsonAsync("/api/companies/establishments", new
        {
            name = "Loja Aceite", zipCode = "88010-001", street, number = "100", neighborhood = "Centro",
            city = "Florianópolis", state = "SC",
        }, ApiTestClient.Json, Ct);
        Assert.Equal(HttpStatusCode.Created, establishmentResponse.StatusCode);
        var establishment = await establishmentResponse.ReadAsAsync<EstablishmentResponse>();

        // 3. ...e o endereço é convertido em coordenadas.
        Assert.Equal(FakeGeocodingProvider.Latitude, establishment.Latitude, 6);
        Assert.Equal(FakeGeocodingProvider.Longitude, establishment.Longitude, 6);

        // 4. A empresa publica uma vaga vinculada ao estabelecimento.
        var body = CompanyTestData.JobBody(establishment.Id);
        body["title"] = $"Vendedor(a) aceite {Guid.NewGuid():N}";
        var job = await (await company.PostAsJsonAsync("/api/jobs", body, ApiTestClient.Json, Ct)).ReadAsAsync<JobDetailsResponse>();
        var publish = await company.PatchAsJsonAsync($"/api/jobs/{job.Id}/status", new { status = "Published" }, ApiTestClient.Json, Ct);
        Assert.Equal(HttpStatusCode.OK, publish.StatusCode);

        // 5. Um candidato acessa a plataforma.
        var candidateAuth = await CreateClient().RegisterCandidateAsync();
        var candidate = CreateClient().WithBearer(candidateAuth.AccessToken);

        // 6. O candidato pesquisa um endereço...
        var places = await candidate.GetFromJsonAsync<List<GeocodingResult>>("/api/geocoding/search?q=Centro%2C%20Florian%C3%B3polis", ApiTestClient.Json, Ct);
        var origin = places!.First();

        // 7. ...escolhe um raio de pesquisa...
        const int radiusKm = 3;

        // 8. ...e a aplicação retorna as vagas disponíveis dentro do raio.
        var nearby = await candidate.GetFromJsonAsync<PagedResult<JobSummary>>(string.Create(CultureInfo.InvariantCulture,
            $"/api/jobs/nearby?latitude={origin.Latitude}&longitude={origin.Longitude}&radiusKm={radiusKm}&title={Uri.EscapeDataString(body["title"]!.ToString()!)}"),
            ApiTestClient.Json, Ct);
        var found = Assert.Single(nearby!.Items);
        Assert.Equal(job.Id, found.Id);

        // 9. O candidato visualiza os resultados no mapa (coordenadas e distância para o marcador).
        Assert.Equal(establishment.Latitude, found.Latitude, 6);
        Assert.True(found.DistanceKm <= radiusKm);

        // 10. O candidato abre uma oportunidade.
        var details = await candidate.GetFromJsonAsync<JobDetailsResponse>($"/api/jobs/{job.Id}", ApiTestClient.Json, Ct);
        Assert.Equal(job.Title, details!.Title);

        // 11. O candidato realiza uma candidatura.
        var apply = await candidate.PostAsJsonAsync($"/api/jobs/{job.Id}/applications", new { message = "Moro perto e tenho disponibilidade." }, ApiTestClient.Json, Ct);
        Assert.Equal(HttpStatusCode.Created, apply.StatusCode);
        var application = await apply.ReadAsAsync<MyApplicationResponse>();

        // 12. A empresa visualiza a candidatura.
        var applicants = await company.GetFromJsonAsync<JobApplicantsResponse>($"/api/jobs/{job.Id}/applications", ApiTestClient.Json, Ct);
        Assert.Equal(application.Id, Assert.Single(applicants!.Applications).Id);

        // 13. A empresa atualiza o status do processo seletivo.
        var update = await company.PatchAsJsonAsync($"/api/applications/{application.Id}/status", new { status = "InSelection" }, ApiTestClient.Json, Ct);
        Assert.Equal(HttpStatusCode.OK, update.StatusCode);

        // 14. O candidato consegue consultar a atualização.
        var mine = await candidate.GetFromJsonAsync<List<MyApplicationResponse>>("/api/candidates/me/applications", ApiTestClient.Json, Ct);
        Assert.Equal(ApplicationStatus.InSelection, Assert.Single(mine!).Status);
    }
}
