using VagaAqui.Domain.Common;

namespace VagaAqui.Domain.Entities;

/// <summary>Unidade física da empresa, onde as vagas presenciais são realizadas.</summary>
public class Establishment : IAuditable
{
    public int Id { get; set; }
    public int CompanyId { get; set; }
    public string Name { get; set; } = null!;
    /// <summary>CEP, somente dígitos (8).</summary>
    public string ZipCode { get; set; } = null!;
    public string Street { get; set; } = null!;
    public string Number { get; set; } = null!;
    public string? Complement { get; set; }
    public string Neighborhood { get; set; } = null!;
    public string City { get; set; } = null!;
    public string State { get; set; } = null!;
    public decimal Latitude { get; set; }
    public decimal Longitude { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public Company Company { get; set; } = null!;
    public ICollection<Job> Jobs { get; set; } = [];

    public bool HasValidCoordinates => GeoCoordinate.IsValid(Latitude, Longitude);
}
