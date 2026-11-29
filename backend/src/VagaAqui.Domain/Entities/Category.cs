namespace VagaAqui.Domain.Entities;

public class Category
{
    public int Id { get; set; }
    public string Name { get; set; } = null!;
    public string Slug { get; set; } = null!;
    /// <summary>Nome do ícone Material Symbols exibido no frontend.</summary>
    public string Icon { get; set; } = null!;

    public ICollection<Job> Jobs { get; set; } = [];
}
