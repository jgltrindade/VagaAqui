using System.Collections.Concurrent;
using VagaAqui.Application.Geocoding;

namespace VagaAqui.IntegrationTests.Infrastructure;

/// <summary>
/// Substitui o Nominatim nos testes (nenhuma chamada externa). Endereços contendo "Inexistente"
/// não são encontrados; os demais retornam um ponto no Centro de Florianópolis.
/// </summary>
public sealed class FakeGeocodingProvider : IGeocodingProvider
{
    public const double Latitude = -27.5966;
    public const double Longitude = -48.5499;

    private readonly ConcurrentQueue<string> _calls = new();

    public IReadOnlyCollection<string> Calls => _calls;

    public int CallsContaining(string text) => _calls.Count(c => c.Contains(text, StringComparison.OrdinalIgnoreCase));

    public Task<IReadOnlyList<GeocodingResult>> SearchAsync(string query, CancellationToken cancellationToken)
    {
        _calls.Enqueue($"q:{query}");
        return Task.FromResult(Result(query));
    }

    public Task<IReadOnlyList<GeocodingResult>> SearchStructuredAsync(AddressQuery address, CancellationToken cancellationToken)
    {
        var key = $"a:{address.Street}|{address.Number}|{address.City}|{address.ZipCode}";
        _calls.Enqueue(key);
        // Simula o comportamento real: com número + CEP não encontra; sem CEP encontra.
        if (address.Street.Contains("SomenteSemCep", StringComparison.OrdinalIgnoreCase) && address.ZipCode is not null)
        {
            return Task.FromResult<IReadOnlyList<GeocodingResult>>([]);
        }

        return Task.FromResult(Result(address.Street));
    }

    private static IReadOnlyList<GeocodingResult> Result(string text) =>
        text.Contains("Inexistente", StringComparison.OrdinalIgnoreCase)
            ? []
            : [new GeocodingResult($"{text}, Florianópolis - SC", Latitude, Longitude, text, null, "Centro", "Florianópolis", "SC", "88010000")];
}
