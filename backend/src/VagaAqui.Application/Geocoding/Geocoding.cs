using System.ComponentModel.DataAnnotations;

namespace VagaAqui.Application.Geocoding;

/// <summary>Local retornado pela geocodificação (coordenadas WGS 84 e endereço estruturado, quando disponível).</summary>
public sealed record GeocodingResult(
    string DisplayName,
    double Latitude,
    double Longitude,
    string? Street,
    string? Number,
    string? Neighborhood,
    string? City,
    string? State,
    string? ZipCode);

/// <summary>Endereço estruturado de um estabelecimento, para geocodificação mais precisa.</summary>
public sealed record AddressQuery
{
    [Required(ErrorMessage = "Informe o logradouro.")]
    [MaxLength(150)]
    public string Street { get; init; } = string.Empty;

    [MaxLength(20)]
    public string? Number { get; init; }

    [MaxLength(100)]
    public string? Neighborhood { get; init; }

    [Required(ErrorMessage = "Informe a cidade.")]
    [MaxLength(100)]
    public string City { get; init; } = string.Empty;

    [Required(ErrorMessage = "Informe o estado.")]
    [StringLength(2, MinimumLength = 2, ErrorMessage = "Use a sigla do estado (ex.: SC).")]
    public string State { get; init; } = string.Empty;

    [MaxLength(9)]
    public string? ZipCode { get; init; }
}

/// <summary>
/// Converte endereços em coordenadas. Implementação com Nominatim (OpenStreetMap) na Infrastructure,
/// respeitando a política de uso: cache, no máximo 1 requisição por segundo e identificação da aplicação.
/// </summary>
public interface IGeocodingService
{
    /// <summary>Busca por texto livre (endereço, bairro ou cidade), limitada ao Brasil.</summary>
    Task<IReadOnlyList<GeocodingResult>> SearchAsync(string query, CancellationToken cancellationToken);

    /// <summary>Melhor correspondência para um endereço estruturado, com tentativas progressivamente menos específicas.</summary>
    Task<GeocodingResult?> GeocodeAddressAsync(AddressQuery address, CancellationToken cancellationToken);
}

/// <summary>Cliente HTTP do provedor de geocodificação (sem cache).</summary>
public interface IGeocodingProvider
{
    Task<IReadOnlyList<GeocodingResult>> SearchAsync(string query, CancellationToken cancellationToken);

    Task<IReadOnlyList<GeocodingResult>> SearchStructuredAsync(AddressQuery address, CancellationToken cancellationToken);
}
