namespace VagaAqui.Domain.Common;

/// <summary>Entidades com datas de criação e atualização preenchidas automaticamente na persistência (UTC).</summary>
public interface IAuditable
{
    DateTime CreatedAt { get; set; }
    DateTime UpdatedAt { get; set; }
}
