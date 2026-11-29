using System.Net;
using System.Net.Http.Json;
using VagaAqui.Application.Geocoding;
using VagaAqui.IntegrationTests.Infrastructure;

namespace VagaAqui.IntegrationTests.Geocoding;

public sealed class GeocodingTests(VagaAquiApiFactory factory) : IntegrationTestBase(factory)
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Search_is_public_and_cached_so_the_provider_is_called_once()
    {
        var unique = $"Bairro Cache {Guid.NewGuid():N}";
        var client = CreateClient();

        var first = await client.GetFromJsonAsync<List<GeocodingResult>>($"/api/geocoding/search?q={Uri.EscapeDataString(unique)}", ApiTestClient.Json, Ct);
        // Mesma consulta com caixa e espaços diferentes: deve vir do cache.
        var second = await client.GetFromJsonAsync<List<GeocodingResult>>(
            $"/api/geocoding/search?q={Uri.EscapeDataString("  " + unique.ToUpperInvariant() + " ")}", ApiTestClient.Json, Ct);

        Assert.Single(first!);
        Assert.Equal(first![0].Latitude, second![0].Latitude);
        Assert.Equal(1, Factory.Geocoding.CallsContaining(unique));
    }

    [Fact]
    public async Task Search_result_survives_memory_cache_through_database_cache()
    {
        var unique = $"Persistente {Guid.NewGuid():N}";
        await CreateClient().GetAsync($"/api/geocoding/search?q={Uri.EscapeDataString(unique)}", Ct);

        var stored = await WithDbAsync(db => Task.FromResult(db.GeocodeCache.Any(g => g.Query.Contains(unique.ToLower()))));

        Assert.True(stored);
    }

    [Theory]
    [InlineData("ab")]
    [InlineData("")]
    public async Task Search_rejects_too_short_queries(string query)
    {
        var response = await CreateClient().GetAsync($"/api/geocoding/search?q={query}", Ct);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Address_lookup_falls_back_to_less_specific_queries()
    {
        var company = await Factory.NewCompanyAsync();
        var street = $"Rua SomenteSemCep {Guid.NewGuid():N}";

        var response = await company.Client.PostAsJsonAsync("/api/geocoding/address",
            new { street, number = "10", city = "Florianópolis", state = "SC", zipCode = "88010001" }, ApiTestClient.Json, Ct);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(2, Factory.Geocoding.CallsContaining(street)); // com CEP (falha) e sem CEP (sucesso)
    }

    [Fact]
    public async Task Address_lookup_returns_404_when_not_found_and_requires_company()
    {
        var company = await Factory.NewCompanyAsync();
        var body = new { street = "Rua Inexistente", number = "1", city = "Florianópolis", state = "SC" };

        var notFound = await company.Client.PostAsJsonAsync("/api/geocoding/address", body, ApiTestClient.Json, Ct);
        var anonymous = await CreateClient().PostAsJsonAsync("/api/geocoding/address", body, ApiTestClient.Json, Ct);

        Assert.Equal(HttpStatusCode.NotFound, notFound.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.StatusCode);
    }
}
