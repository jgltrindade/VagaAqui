using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VagaAqui.Application.Common;
using VagaAqui.Application.Geo;
using VagaAqui.Application.Jobs;
using VagaAqui.IntegrationTests.Infrastructure;

namespace VagaAqui.IntegrationTests.Search;

/// <summary>
/// Busca por proximidade. Cada teste usa uma origem aleatória na Amazônia, longe dos dados do seed
/// e dos demais testes, para que só as vagas criadas no próprio teste fiquem dentro do raio.
/// </summary>
public sealed class GeoSearchTests(VagaAquiApiFactory factory) : IntegrationTestBase(factory)
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private static int _originSequence = -1;

    /// <summary>
    /// Origem exclusiva do teste: grade com 2° (~220 km) entre pontos, para que raios de até 50 km
    /// de testes diferentes nunca se sobreponham.
    /// </summary>
    private static GeoPoint RandomOrigin()
    {
        var i = Interlocked.Increment(ref _originSequence);
        return new GeoPoint(-2 - 2 * (i % 4), -72 + 2 * (i / 4));
    }

    /// <summary>Ponto a <paramref name="km"/> ao norte da origem.</summary>
    private static GeoPoint North(GeoPoint origin, double km) => origin with { Latitude = origin.Latitude + km / GeoMath.KmPerDegreeLatitude };

    private async Task<int> JobAtAsync(CompanyContext company, GeoPoint point, string title, Action<Dictionary<string, object?>>? customize = null)
    {
        var establishment = await company.CreateEstablishmentAsync(
            CompanyTestData.EstablishmentBody(name: title, latitude: Math.Round(point.Latitude, 6), longitude: Math.Round(point.Longitude, 6)));
        var body = CompanyTestData.JobBody(establishment.Id);
        body["title"] = title;
        customize?.Invoke(body);
        var job = await company.CreateJobAsync(establishment.Id, body);
        (await company.ChangeStatusAsync(job.Id, "Published")).EnsureSuccessStatusCode();
        return job.Id;
    }

    private Task<PagedResult<JobSummary>?> NearbyAsync(GeoPoint origin, double radius, string extra = "") =>
        CreateClient().GetFromJsonAsync<PagedResult<JobSummary>>(
            string.Create(CultureInfo.InvariantCulture, $"/api/jobs/nearby?latitude={origin.Latitude}&longitude={origin.Longitude}&radiusKm={radius}{extra}"),
            ApiTestClient.Json, Ct);

    [Fact]
    public async Task Returns_only_jobs_inside_the_radius_ordered_by_distance()
    {
        var origin = RandomOrigin();
        var company = await Factory.NewCompanyAsync();
        var at05 = await JobAtAsync(company, North(origin, 0.5), "A 0,5 km");
        var at25 = await JobAtAsync(company, North(origin, 2.5), "A 2,5 km");
        var at49 = await JobAtAsync(company, North(origin, 4.9), "A 4,9 km");
        var at8 = await JobAtAsync(company, North(origin, 8), "A 8 km");
        var at30 = await JobAtAsync(company, North(origin, 30), "A 30 km");
        // Canto do retângulo de 5 km (4,5 km ao norte e 4,5 km a leste ≈ 6,4 km): passa no pré-filtro, não no raio.
        var corner = North(origin, 4.5) with { Longitude = origin.Longitude + 4.5 / (GeoMath.KmPerDegreeLatitude * Math.Cos(origin.Latitude * Math.PI / 180)) };
        var atCorner = await JobAtAsync(company, corner, "No canto");

        var within5 = await NearbyAsync(origin, 5);
        var within10 = await NearbyAsync(origin, 10);
        var within50 = await NearbyAsync(origin, 50);

        Assert.Equal([at05, at25, at49], within5!.Items.Select(j => j.Id));
        Assert.Equal(3, within5.TotalCount);
        Assert.Equal(0.5, within5.Items[0].DistanceKm!.Value, 1);
        Assert.Equal(4.9, within5.Items[2].DistanceKm!.Value, 1);
        Assert.Equal([at05, at25, at49, atCorner, at8], within10!.Items.Select(j => j.Id)); // canto ≈ 6,4 km
        Assert.Equal(6, within50!.TotalCount);
        Assert.Contains(at30, within50.Items.Select(j => j.Id));
        Assert.True(within50.Items.Zip(within50.Items.Skip(1)).All(p => p.First.DistanceKm <= p.Second.DistanceKm));
    }

    [Fact]
    public async Task Excludes_drafts_paused_closed_and_expired_jobs()
    {
        var origin = RandomOrigin();
        var company = await Factory.NewCompanyAsync();
        var visible = await JobAtAsync(company, North(origin, 1), "Visível");
        var paused = await JobAtAsync(company, North(origin, 1.1), "Pausada");
        await company.ChangeStatusAsync(paused, "Paused");
        var closed = await JobAtAsync(company, North(origin, 1.2), "Encerrada");
        await company.ChangeStatusAsync(closed, "Closed");
        var expired = await JobAtAsync(company, North(origin, 1.3), "Expirada");
        await WithDbAsync(async db =>
        {
            var job = await db.Jobs.SingleAsync(j => j.Id == expired, Ct);
            job.ApplicationDeadline = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(-3);
            await db.SaveChangesAsync(Ct);
        });
        var establishment = await company.CreateEstablishmentAsync(CompanyTestData.EstablishmentBody(
            latitude: North(origin, 1.4).Latitude, longitude: origin.Longitude));
        await company.CreateJobAsync(establishment.Id); // rascunho

        var result = await NearbyAsync(origin, 3);

        Assert.Equal([visible], result!.Items.Select(j => j.Id));
    }

    [Fact]
    public async Task Paginates_after_sorting_by_distance()
    {
        var origin = RandomOrigin();
        var company = await Factory.NewCompanyAsync();
        var ids = new List<int>();
        foreach (var km in new[] { 0.3, 0.6, 0.9 })
        {
            ids.Add(await JobAtAsync(company, North(origin, km), $"A {km} km"));
        }

        var page1 = await NearbyAsync(origin, 1, "&pageSize=2&page=1");
        var page2 = await NearbyAsync(origin, 1, "&pageSize=2&page=2");

        Assert.Equal(3, page1!.TotalCount);
        Assert.True(page1.HasNextPage);
        Assert.Equal(ids.Take(2), page1.Items.Select(j => j.Id));
        Assert.Equal([ids[2]], page2!.Items.Select(j => j.Id));
        Assert.False(page2.HasNextPage);
    }

    [Fact]
    public async Task Combines_radius_with_filters()
    {
        var origin = RandomOrigin();
        var company = await Factory.NewCompanyAsync();
        var clt = await JobAtAsync(company, North(origin, 1), "Padeiro CLT", b => { b["contractType"] = "Clt"; b["salaryMin"] = 2500m; b["salaryMax"] = 3000m; });
        await JobAtAsync(company, North(origin, 1.5), "Padeiro PJ", b => { b["contractType"] = "Pj"; b["salaryMin"] = 2500m; b["salaryMax"] = 3000m; });
        await JobAtAsync(company, North(origin, 2), "Padeiro barato", b => { b["contractType"] = "Clt"; b["salaryMin"] = 1500m; b["salaryMax"] = 1800m; });
        await JobAtAsync(company, North(origin, 2.5), "Caixa", b => { b["contractType"] = "Clt"; b["salaryMin"] = 2600m; b["salaryMax"] = 2800m; });

        var result = await NearbyAsync(origin, 5, "&keyword=padeiro&contractTypes=Clt&salaryFrom=2000");

        Assert.Equal([clt], result!.Items.Select(j => j.Id));
    }

    [Theory]
    [InlineData("latitude=-27.5&longitude=-48.5&radiusKm=7", "RadiusKm")]
    [InlineData("latitude=95&longitude=-48.5&radiusKm=5", "Latitude")]
    [InlineData("latitude=-27.5&longitude=-190&radiusKm=5", "Longitude")]
    [InlineData("latitude=0&longitude=0&radiusKm=5", "Latitude")]
    [InlineData("longitude=-48.5&radiusKm=5", "Latitude")]
    [InlineData("latitude=-27.5&longitude=-48.5", "RadiusKm")]
    public async Task Rejects_invalid_coordinates_and_radius(string query, string field)
    {
        var response = await CreateClient().GetAsync($"/api/jobs/nearby?{query}", Ct);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains(field, (await response.ReadAsAsync<ValidationProblemDetails>()).Errors.Keys);
    }

    [Fact]
    public async Task Map_returns_markers_inside_visible_area_and_rejects_huge_areas()
    {
        var origin = RandomOrigin();
        var company = await Factory.NewCompanyAsync();
        var inside = await JobAtAsync(company, North(origin, 1), "Dentro da área");
        await JobAtAsync(company, North(origin, 40), "Fora da área");
        var delta = 5 / GeoMath.KmPerDegreeLatitude;

        var map = await CreateClient().GetFromJsonAsync<JobMapResponse>(string.Create(CultureInfo.InvariantCulture,
            $"/api/jobs/map?minLatitude={origin.Latitude - delta}&maxLatitude={origin.Latitude + delta}&minLongitude={origin.Longitude - delta}&maxLongitude={origin.Longitude + delta}"),
            ApiTestClient.Json, Ct);
        var huge = await CreateClient().GetAsync("/api/jobs/map?minLatitude=-30&maxLatitude=-20&minLongitude=-50&maxLongitude=-40", Ct);

        Assert.Equal([inside], map!.Markers.Select(m => m.Id));
        Assert.False(map.Truncated);
        Assert.Equal(HttpStatusCode.BadRequest, huge.StatusCode);
    }
}
