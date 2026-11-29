using VagaAqui.Application.Geo;
using VagaAqui.Application.Jobs;
using VagaAqui.Domain.Enums;

namespace VagaAqui.UnitTests.Geo;

public sealed class GeoMathTests
{
    private static readonly GeoPoint FlorianopolisCentro = new(-27.5969, -48.5495);

    [Fact]
    public void Distance_to_itself_is_zero()
    {
        Assert.Equal(0, GeoMath.HaversineKm(FlorianopolisCentro, FlorianopolisCentro), 9);
    }

    [Theory]
    // Referências calculadas de forma independente (calculadora de grande círculo, R = 6371 km).
    [InlineData(-27.5969, -48.5495, -23.5505, -46.6333, 489.5, 2.0)] // Florianópolis → São Paulo
    [InlineData(-27.5969, -48.5495, -27.6008, -48.5196, 2.98, 0.05)]  // Centro → Trindade
    [InlineData(0, 0, 0, 1, 111.19, 0.05)]                               // 1° no equador
    [InlineData(0, 0, 1, 0, 111.19, 0.05)]                               // 1° de latitude
    public void Haversine_matches_known_distances(double lat1, double lon1, double lat2, double lon2, double expectedKm, double toleranceKm)
    {
        var distance = GeoMath.HaversineKm(new GeoPoint(lat1, lon1), new GeoPoint(lat2, lon2));

        Assert.InRange(distance, expectedKm - toleranceKm, expectedKm + toleranceKm);
    }

    [Fact]
    public void Haversine_is_symmetric()
    {
        var other = new GeoPoint(-27.43, -48.46);
        Assert.Equal(GeoMath.HaversineKm(FlorianopolisCentro, other), GeoMath.HaversineKm(other, FlorianopolisCentro), 9);
    }

    [Theory]
    [InlineData(1)]
    [InlineData(5)]
    [InlineData(50)]
    public void Bounding_box_contains_every_point_of_the_circle(double radiusKm)
    {
        var box = GeoMath.BoundingBoxAround(FlorianopolisCentro, radiusKm);

        // Pontos na borda do círculo em 36 direções.
        for (var bearing = 0; bearing < 360; bearing += 10)
        {
            var point = Destination(FlorianopolisCentro, radiusKm * 0.999, bearing);
            Assert.True(box.Contains(point), $"Ponto a {bearing}° fora do retângulo.");
        }
    }

    [Fact]
    public void Bounding_box_is_wider_in_longitude_away_from_equator()
    {
        var box = GeoMath.BoundingBoxAround(FlorianopolisCentro, 10);

        Assert.True(box.MaxLongitude - box.MinLongitude > box.MaxLatitude - box.MinLatitude);
    }

    [Theory]
    [InlineData(1, true)]
    [InlineData(25, true)]
    [InlineData(50, true)]
    [InlineData(7, false)]
    [InlineData(100, false)]
    [InlineData(0, false)]
    public void Only_interface_radii_are_allowed(double radius, bool allowed)
    {
        Assert.Equal(allowed, SearchRadius.IsAllowed(radius));
    }

    [Fact]
    public void Ranking_filters_the_bounding_box_corners_and_sorts_by_distance()
    {
        var origin = FlorianopolisCentro;
        var far = Destination(origin, 4.5 * Math.Sqrt(2), 45);  // canto do retângulo de 5 km: ~6,4 km
        var near = Destination(origin, 1, 90);
        var mid = Destination(origin, 3, 180);
        var sameDistanceNewer = Destination(origin, 3, 0);

        var ranked = JobSearchService.RankByDistance(
            [Summary(1, far), Summary(2, mid, daysAgo: 5), Summary(3, near), Summary(4, sameDistanceNewer, daysAgo: 1)],
            origin, 5);

        Assert.Equal([3, 4, 2], ranked.Select(j => j.Id));
        Assert.Equal(1.0, ranked[0].DistanceKm!.Value, 1);
    }

    private static JobSummary Summary(int id, GeoPoint point, int daysAgo = 0) => new(
        id, $"Vaga {id}", 1, "Empresa", false, 1, "Categoria", "work", ContractType.Clt, ExperienceLevel.Junior,
        null, null, 1, "Centro", "Florianópolis", "SC", point.Latitude, point.Longitude,
        DateTime.UtcNow.AddDays(-daysAgo), DateOnly.FromDateTime(DateTime.UtcNow).AddDays(10), null);

    /// <summary>Ponto a uma distância e direção (fórmula direta da esfera).</summary>
    private static GeoPoint Destination(GeoPoint origin, double distanceKm, double bearingDegrees)
    {
        var angular = distanceKm / GeoMath.EarthRadiusKm;
        var bearing = bearingDegrees * Math.PI / 180;
        var lat1 = origin.Latitude * Math.PI / 180;
        var lon1 = origin.Longitude * Math.PI / 180;
        var lat2 = Math.Asin(Math.Sin(lat1) * Math.Cos(angular) + Math.Cos(lat1) * Math.Sin(angular) * Math.Cos(bearing));
        var lon2 = lon1 + Math.Atan2(Math.Sin(bearing) * Math.Sin(angular) * Math.Cos(lat1), Math.Cos(angular) - Math.Sin(lat1) * Math.Sin(lat2));
        return new GeoPoint(lat2 * 180 / Math.PI, lon2 * 180 / Math.PI);
    }
}
