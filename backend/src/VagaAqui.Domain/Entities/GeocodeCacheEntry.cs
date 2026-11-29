namespace VagaAqui.Domain.Entities;

/// <summary>
/// Cache persistente de respostas do serviço de geocodificação, para não consultar
/// novamente endereços já conhecidos (política de uso do Nominatim).
/// </summary>
public class GeocodeCacheEntry
{
    public int Id { get; set; }
    /// <summary>SHA-256 (hex) da consulta normalizada.</summary>
    public string QueryKey { get; set; } = null!;
    public string Query { get; set; } = null!;
    public string ResultJson { get; set; } = null!;
    public DateTime CreatedAt { get; set; }
}
