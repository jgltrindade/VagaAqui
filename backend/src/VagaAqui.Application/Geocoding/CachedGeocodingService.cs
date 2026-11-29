using System.Globalization;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;
using VagaAqui.Application.Auth;
using VagaAqui.Application.Interfaces;
using VagaAqui.Domain.Entities;

namespace VagaAqui.Application.Geocoding;

/// <summary>
/// Geocodificação com cache em dois níveis (memória e banco), para não repetir consultas
/// de endereços já conhecidos ao serviço público (política de uso do Nominatim).
/// </summary>
public sealed class CachedGeocodingService(
    IGeocodingProvider provider,
    IAppDbContext db,
    IMemoryCache memoryCache,
    TimeProvider timeProvider,
    ILogger<CachedGeocodingService> logger) : IGeocodingService
{
    /// <summary>Respostas antigas são renovadas: endereços e mapas mudam com o tempo.</summary>
    private static readonly TimeSpan PersistentTtl = TimeSpan.FromDays(90);
    private static readonly TimeSpan MemoryTtl = TimeSpan.FromHours(6);

    public Task<IReadOnlyList<GeocodingResult>> SearchAsync(string query, CancellationToken cancellationToken)
    {
        var normalized = Normalize(query);
        return GetOrFetchAsync($"q:{normalized}", normalized, ct => provider.SearchAsync(normalized, ct), cancellationToken);
    }

    public async Task<GeocodingResult?> GeocodeAddressAsync(AddressQuery address, CancellationToken cancellationToken)
    {
        // Do mais específico ao mais genérico: com número e CEP; sem CEP; sem número (rua + cidade).
        var attempts = new List<AddressQuery> { address };
        if (!string.IsNullOrWhiteSpace(address.ZipCode))
        {
            attempts.Add(address with { ZipCode = null });
        }

        if (!string.IsNullOrWhiteSpace(address.Number))
        {
            attempts.Add(address with { ZipCode = null, Number = null });
        }

        foreach (var attempt in attempts)
        {
            var key = Normalize(string.Join('|', attempt.Street, attempt.Number, attempt.City, attempt.State, attempt.ZipCode));
            var results = await GetOrFetchAsync($"a:{key}", key, ct => provider.SearchStructuredAsync(attempt, ct), cancellationToken);
            if (results.Count > 0)
            {
                return results[0];
            }
        }

        return null;
    }

    private async Task<IReadOnlyList<GeocodingResult>> GetOrFetchAsync(
        string cacheKey,
        string queryText,
        Func<CancellationToken, Task<IReadOnlyList<GeocodingResult>>> fetch,
        CancellationToken cancellationToken)
    {
        if (memoryCache.TryGetValue(cacheKey, out IReadOnlyList<GeocodingResult>? cached) && cached is not null)
        {
            return cached;
        }

        var hash = SecureTokens.Hash(cacheKey);
        var now = timeProvider.GetUtcNow().UtcDateTime;
        var entry = await db.GeocodeCache.SingleOrDefaultAsync(g => g.QueryKey == hash, cancellationToken);
        if (entry is not null && now - entry.CreatedAt < PersistentTtl)
        {
            var stored = JsonSerializer.Deserialize<List<GeocodingResult>>(entry.ResultJson) ?? [];
            memoryCache.Set(cacheKey, (IReadOnlyList<GeocodingResult>)stored, MemoryTtl);
            return stored;
        }

        var results = await fetch(cancellationToken);
        var json = JsonSerializer.Serialize(results);
        if (entry is null)
        {
            db.GeocodeCache.Add(new GeocodeCacheEntry
            {
                QueryKey = hash,
                Query = queryText.Length > 500 ? queryText[..500] : queryText,
                ResultJson = json,
                CreatedAt = now,
            });
        }
        else
        {
            entry.ResultJson = json;
            entry.CreatedAt = now;
        }

        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex)
        {
            // Duas requisições simultâneas para o mesmo endereço: o resultado já está salvo pela outra.
            logger.LogDebug(ex, "Entrada de cache de geocodificação já existente.");
        }

        memoryCache.Set(cacheKey, results, MemoryTtl);
        return results;
    }

    /// <summary>Minúsculas, espaços simples e sem espaços nas pontas: "Rua  X, Centro " ≡ "rua x, centro".</summary>
    public static string Normalize(string value)
    {
        var builder = new StringBuilder(value.Length);
        var previousSpace = false;
        foreach (var c in value.Trim().ToLower(CultureInfo.GetCultureInfo("pt-BR")))
        {
            if (char.IsWhiteSpace(c))
            {
                if (!previousSpace)
                {
                    builder.Append(' ');
                }

                previousSpace = true;
            }
            else
            {
                builder.Append(c);
                previousSpace = false;
            }
        }

        return builder.ToString();
    }
}
