namespace VagaAqui.Infrastructure.Geocoding;

public sealed class NominatimOptions
{
    public const string SectionName = "Geocoding:Nominatim";

    public string BaseUrl { get; set; } = "https://nominatim.openstreetmap.org/";

    /// <summary>
    /// Contato do responsável pela instalação (URL ou e-mail), incluído no User-Agent conforme a
    /// política de uso do Nominatim. Configure em produção.
    /// </summary>
    public string? Contact { get; set; }

    /// <summary>Intervalo mínimo entre requisições (a política exige no máximo 1 por segundo).</summary>
    public int MinIntervalMilliseconds { get; set; } = 1100;

    public int TimeoutSeconds { get; set; } = 10;

    public int MaxResults { get; set; } = 5;
}
