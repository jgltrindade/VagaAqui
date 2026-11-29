namespace VagaAqui.Application.Geo;

/// <summary>Ponto geográfico em graus decimais (WGS 84).</summary>
public readonly record struct GeoPoint(double Latitude, double Longitude);

/// <summary>Retângulo de latitude/longitude usado como pré-filtro indexado no banco.</summary>
public readonly record struct BoundingBox(double MinLatitude, double MaxLatitude, double MinLongitude, double MaxLongitude)
{
    public bool Contains(GeoPoint point) =>
        point.Latitude >= MinLatitude && point.Latitude <= MaxLatitude
        && point.Longitude >= MinLongitude && point.Longitude <= MaxLongitude;
}

/// <summary>Cálculos de distância sobre a superfície terrestre (modelo esférico).</summary>
public static class GeoMath
{
    /// <summary>Raio médio da Terra (IUGG), em quilômetros.</summary>
    public const double EarthRadiusKm = 6371.0088;

    /// <summary>Quilômetros por grau de latitude (aproximação esférica).</summary>
    public const double KmPerDegreeLatitude = Math.PI * EarthRadiusKm / 180;

    /// <summary>
    /// Distância em linha reta (ortodrômica) entre dois pontos, pela fórmula de Haversine.
    /// Não é a distância percorrida por ruas.
    /// </summary>
    public static double HaversineKm(GeoPoint from, GeoPoint to)
    {
        var dLat = ToRadians(to.Latitude - from.Latitude);
        var dLon = ToRadians(to.Longitude - from.Longitude);
        var lat1 = ToRadians(from.Latitude);
        var lat2 = ToRadians(to.Latitude);

        var a = Math.Sin(dLat / 2) * Math.Sin(dLat / 2)
                + Math.Cos(lat1) * Math.Cos(lat2) * Math.Sin(dLon / 2) * Math.Sin(dLon / 2);
        var c = 2 * Math.Atan2(Math.Sqrt(a), Math.Sqrt(1 - a));
        return EarthRadiusKm * c;
    }

    /// <summary>
    /// Menor retângulo que contém o círculo de raio <paramref name="radiusKm"/> ao redor do ponto.
    /// Os cantos ficam fora do círculo: o filtro exato é feito depois, com Haversine.
    /// </summary>
    public static BoundingBox BoundingBoxAround(GeoPoint center, double radiusKm)
    {
        var deltaLat = radiusKm / KmPerDegreeLatitude;
        // Longitude: 1 grau encolhe com o cosseno da latitude. Perto dos polos, cobre todas as longitudes.
        var cosLat = Math.Cos(ToRadians(center.Latitude));
        var deltaLon = cosLat < 1e-6 ? 180 : Math.Min(180, radiusKm / (KmPerDegreeLatitude * cosLat));

        return new BoundingBox(
            Math.Max(-90, center.Latitude - deltaLat),
            Math.Min(90, center.Latitude + deltaLat),
            Math.Max(-180, center.Longitude - deltaLon),
            Math.Min(180, center.Longitude + deltaLon));
    }

    private static double ToRadians(double degrees) => degrees * Math.PI / 180;
}

/// <summary>Raios de busca oferecidos na interface (RF07).</summary>
public static class SearchRadius
{
    public static readonly IReadOnlyList<int> AllowedKm = [1, 3, 5, 10, 15, 25, 50];

    public static bool IsAllowed(double radiusKm) => AllowedKm.Any(r => Math.Abs(r - radiusKm) < 1e-9);
}
