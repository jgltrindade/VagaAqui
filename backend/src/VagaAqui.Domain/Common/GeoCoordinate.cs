namespace VagaAqui.Domain.Common;

/// <summary>Regras de validade de coordenadas geográficas (WGS 84).</summary>
public static class GeoCoordinate
{
    public const double MinLatitude = -90;
    public const double MaxLatitude = 90;
    public const double MinLongitude = -180;
    public const double MaxLongitude = 180;

    public static bool IsValidLatitude(double latitude) =>
        latitude is >= MinLatitude and <= MaxLatitude;

    public static bool IsValidLongitude(double longitude) =>
        longitude is >= MinLongitude and <= MaxLongitude;

    /// <summary>
    /// Coordenadas utilizáveis na busca: dentro dos limites e diferentes de (0, 0),
    /// valor típico de geocodificação ausente ou mal preenchida.
    /// </summary>
    public static bool IsValid(double latitude, double longitude) =>
        IsValidLatitude(latitude) && IsValidLongitude(longitude) && !(latitude == 0 && longitude == 0);

    public static bool IsValid(decimal latitude, decimal longitude) =>
        IsValid((double)latitude, (double)longitude);
}
