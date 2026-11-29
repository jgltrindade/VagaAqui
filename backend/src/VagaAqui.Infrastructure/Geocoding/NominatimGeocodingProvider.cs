using System.Globalization;
using System.Net.Http.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using VagaAqui.Application.Common.Exceptions;
using VagaAqui.Application.Geocoding;

namespace VagaAqui.Infrastructure.Geocoding;

/// <summary>
/// Cliente do Nominatim (OpenStreetMap). Respeita a política de uso: identificação no User-Agent
/// (configurado no HttpClient), no máximo 1 requisição por segundo (fila global) e resultados
/// limitados ao Brasil.
/// </summary>
internal sealed class NominatimGeocodingProvider(
    HttpClient httpClient,
    IOptions<NominatimOptions> options,
    NominatimThrottle throttle,
    ILogger<NominatimGeocodingProvider> logger) : IGeocodingProvider
{
    public Task<IReadOnlyList<GeocodingResult>> SearchAsync(string query, CancellationToken cancellationToken) =>
        RequestAsync(new Dictionary<string, string?> { ["q"] = query }, cancellationToken);

    public Task<IReadOnlyList<GeocodingResult>> SearchStructuredAsync(AddressQuery address, CancellationToken cancellationToken)
    {
        var street = string.IsNullOrWhiteSpace(address.Number) ? address.Street : $"{address.Number} {address.Street}";
        return RequestAsync(new Dictionary<string, string?>
        {
            ["street"] = street,
            ["city"] = address.City,
            ["state"] = address.State,
            ["postalcode"] = string.IsNullOrWhiteSpace(address.ZipCode) ? null : FormatZip(address.ZipCode),
        }, cancellationToken);
    }

    private async Task<IReadOnlyList<GeocodingResult>> RequestAsync(Dictionary<string, string?> parameters, CancellationToken cancellationToken)
    {
        var settings = options.Value;
        parameters["format"] = "jsonv2";
        parameters["addressdetails"] = "1";
        parameters["countrycodes"] = "br";
        parameters["accept-language"] = "pt-BR";
        parameters["limit"] = settings.MaxResults.ToString(CultureInfo.InvariantCulture);

        var queryString = string.Join('&', parameters
            .Where(p => !string.IsNullOrWhiteSpace(p.Value))
            .Select(p => $"{p.Key}={Uri.EscapeDataString(p.Value!)}"));

        await throttle.WaitAsync(cancellationToken);
        try
        {
            var places = await httpClient.GetFromJsonAsync<List<NominatimPlace>>($"search?{queryString}", cancellationToken) ?? [];
            return places.Select(Map).OfType<GeocodingResult>().ToList();
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException { InnerException: TimeoutException } or System.Text.Json.JsonException)
        {
            logger.LogWarning(ex, "Falha ao consultar o serviço de geocodificação.");
            throw new ExternalServiceException("O serviço de localização está indisponível no momento. Tente novamente em instantes.", ex);
        }
        finally
        {
            throttle.Release();
        }
    }

    private static GeocodingResult? Map(NominatimPlace place)
    {
        if (!double.TryParse(place.Lat, NumberStyles.Float, CultureInfo.InvariantCulture, out var lat)
            || !double.TryParse(place.Lon, NumberStyles.Float, CultureInfo.InvariantCulture, out var lon))
        {
            return null;
        }

        var a = place.Address;
        var state = a?.Iso3166Lvl4 is { Length: 5 } iso && iso.StartsWith("BR-", StringComparison.Ordinal) ? iso[3..] : null;
        return new GeocodingResult(
            place.DisplayName ?? string.Empty,
            Math.Round(lat, 6),
            Math.Round(lon, 6),
            a?.Road,
            a?.HouseNumber,
            a?.Suburb ?? a?.Neighbourhood ?? a?.CityDistrict ?? a?.Quarter,
            a?.City ?? a?.Town ?? a?.Village ?? a?.Municipality,
            state,
            a?.Postcode is null ? null : new string(a.Postcode.Where(char.IsAsciiDigit).ToArray()));
    }

    private static string FormatZip(string zip)
    {
        var digits = new string(zip.Where(char.IsAsciiDigit).ToArray());
        return digits.Length == 8 ? $"{digits[..5]}-{digits[5..]}" : digits;
    }

    private sealed record NominatimPlace(
        [property: JsonPropertyName("lat")] string? Lat,
        [property: JsonPropertyName("lon")] string? Lon,
        [property: JsonPropertyName("display_name")] string? DisplayName,
        [property: JsonPropertyName("address")] NominatimAddress? Address);

    private sealed record NominatimAddress(
        [property: JsonPropertyName("road")] string? Road,
        [property: JsonPropertyName("house_number")] string? HouseNumber,
        [property: JsonPropertyName("suburb")] string? Suburb,
        [property: JsonPropertyName("neighbourhood")] string? Neighbourhood,
        [property: JsonPropertyName("city_district")] string? CityDistrict,
        [property: JsonPropertyName("quarter")] string? Quarter,
        [property: JsonPropertyName("city")] string? City,
        [property: JsonPropertyName("town")] string? Town,
        [property: JsonPropertyName("village")] string? Village,
        [property: JsonPropertyName("municipality")] string? Municipality,
        [property: JsonPropertyName("ISO3166-2-lvl4")] string? Iso3166Lvl4,
        [property: JsonPropertyName("postcode")] string? Postcode);
}

/// <summary>Fila global (singleton): garante o intervalo mínimo entre requisições ao Nominatim.</summary>
internal sealed class NominatimThrottle(IOptions<NominatimOptions> options, TimeProvider timeProvider)
{
    private readonly SemaphoreSlim _gate = new(1, 1);
    private DateTimeOffset _lastRequest = DateTimeOffset.MinValue;

    public async Task WaitAsync(CancellationToken cancellationToken)
    {
        await _gate.WaitAsync(cancellationToken);
        var wait = _lastRequest + TimeSpan.FromMilliseconds(options.Value.MinIntervalMilliseconds) - timeProvider.GetUtcNow();
        if (wait > TimeSpan.Zero)
        {
            try
            {
                await Task.Delay(wait, timeProvider, cancellationToken);
            }
            catch
            {
                _gate.Release();
                throw;
            }
        }
    }

    public void Release()
    {
        _lastRequest = timeProvider.GetUtcNow();
        _gate.Release();
    }
}
