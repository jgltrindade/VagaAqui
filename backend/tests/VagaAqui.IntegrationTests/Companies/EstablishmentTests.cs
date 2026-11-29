using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc;
using VagaAqui.Application.Companies;
using VagaAqui.IntegrationTests.Infrastructure;

namespace VagaAqui.IntegrationTests.Companies;

public sealed class EstablishmentTests(VagaAquiApiFactory factory) : IntegrationTestBase(factory)
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Creates_establishment_with_coordinates_confirmed_on_the_map()
    {
        var company = await Factory.NewCompanyAsync();

        var created = await company.CreateEstablishmentAsync(CompanyTestData.EstablishmentBody(latitude: -27.6008123, longitude: -48.5196456));

        Assert.Equal(-27.600812, created.Latitude, 6);
        Assert.Equal(-48.519646, created.Longitude, 6);
        Assert.Equal("88010001", created.ZipCode); // CEP sem pontuação
        Assert.Equal(0, created.JobsCount);
    }

    [Fact]
    public async Task Geocodes_address_when_coordinates_are_not_informed()
    {
        var company = await Factory.NewCompanyAsync();
        var street = $"Rua Geocodificada {Guid.NewGuid():N}";

        var created = await company.CreateEstablishmentAsync(CompanyTestData.EstablishmentBody(latitude: null, longitude: null, street: street));

        Assert.Equal(FakeGeocodingProvider.Latitude, created.Latitude, 6);
        Assert.Equal(1, Factory.Geocoding.CallsContaining(street));
    }

    [Fact]
    public async Task Rejects_address_that_cannot_be_located_without_coordinates()
    {
        var company = await Factory.NewCompanyAsync();

        var response = await company.Client.PostAsJsonAsync("/api/companies/establishments",
            CompanyTestData.EstablishmentBody(latitude: null, longitude: null, street: "Rua Inexistente"), ApiTestClient.Json, Ct);

        Assert.Equal(HttpStatusCode.UnprocessableEntity, response.StatusCode);
    }

    [Theory]
    [InlineData(0.0, 0.0)]       // "ilha nula": geocodificação ausente
    [InlineData(95.0, -48.5)]    // fora da faixa
    public async Task Rejects_invalid_coordinates(double latitude, double longitude)
    {
        var company = await Factory.NewCompanyAsync();

        var response = await company.Client.PostAsJsonAsync("/api/companies/establishments",
            CompanyTestData.EstablishmentBody(latitude: latitude, longitude: longitude), ApiTestClient.Json, Ct);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Validates_required_fields_zip_code_and_state()
    {
        var company = await Factory.NewCompanyAsync();

        var response = await company.Client.PostAsJsonAsync("/api/companies/establishments", new
        {
            name = "", zipCode = "123", street = "Rua A", number = "1", neighborhood = "Centro", city = "Florianópolis", state = "XX",
        }, ApiTestClient.Json, Ct);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.ReadAsAsync<ValidationProblemDetails>();
        Assert.Contains("Name", problem.Errors.Keys);
        Assert.Contains("ZipCode", problem.Errors.Keys);
        Assert.Contains("State", problem.Errors.Keys);
    }

    [Fact]
    public async Task Company_sees_and_manages_only_its_own_establishments()
    {
        var owner = await Factory.NewCompanyAsync();
        var other = await Factory.NewCompanyAsync();
        var establishment = await owner.CreateEstablishmentAsync();

        var otherList = await other.Client.GetFromJsonAsync<List<EstablishmentResponse>>("/api/companies/establishments", ApiTestClient.Json, Ct);
        var otherUpdate = await other.Client.PutAsJsonAsync($"/api/companies/establishments/{establishment.Id}",
            CompanyTestData.EstablishmentBody(name: "Invadido"), ApiTestClient.Json, Ct);
        var otherDelete = await other.Client.DeleteAsync($"/api/companies/establishments/{establishment.Id}", Ct);

        Assert.Empty(otherList!);
        Assert.Equal(HttpStatusCode.NotFound, otherUpdate.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, otherDelete.StatusCode);
    }

    [Fact]
    public async Task Updates_establishment_address_and_location()
    {
        var company = await Factory.NewCompanyAsync();
        var establishment = await company.CreateEstablishmentAsync();

        var response = await company.Client.PutAsJsonAsync($"/api/companies/establishments/{establishment.Id}",
            CompanyTestData.EstablishmentBody(name: "Loja Trindade", latitude: -27.5893, longitude: -48.5197), ApiTestClient.Json, Ct);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var updated = await response.ReadAsAsync<EstablishmentResponse>();
        Assert.Equal("Loja Trindade", updated.Name);
        Assert.Equal(-27.5893, updated.Latitude, 6);
    }

    [Fact]
    public async Task Cannot_delete_establishment_with_jobs()
    {
        var company = await Factory.NewCompanyAsync();
        var withJob = await company.CreateEstablishmentAsync();
        var empty = await company.CreateEstablishmentAsync(CompanyTestData.EstablishmentBody(name: "Sem vagas"));
        await company.CreateJobAsync(withJob.Id);

        Assert.Equal(HttpStatusCode.Conflict, (await company.Client.DeleteAsync($"/api/companies/establishments/{withJob.Id}", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await company.Client.DeleteAsync($"/api/companies/establishments/{empty.Id}", Ct)).StatusCode);
    }

    [Fact]
    public async Task Candidates_cannot_manage_establishments()
    {
        var candidate = await CreateClient().RegisterCandidateAsync();

        var response = await CreateClient().WithBearer(candidate.AccessToken).GetAsync("/api/companies/establishments", Ct);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }
}
