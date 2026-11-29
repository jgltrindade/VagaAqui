using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using VagaAqui.Domain.Entities;

namespace VagaAqui.Infrastructure.Configurations;

internal sealed class CompanyConfiguration : IEntityTypeConfiguration<Company>
{
    public void Configure(EntityTypeBuilder<Company> builder)
    {
        builder.ToTable("Companies");
        builder.HasKey(c => c.Id);
        builder.HasIndex(c => c.UserId).IsUnique();
        builder.Property(c => c.LegalName).HasMaxLength(FieldLengths.ShortText).IsRequired();
        builder.Property(c => c.TradeName).HasMaxLength(FieldLengths.ShortText).IsRequired();
        // Índice único em coluna anulável: o MySQL permite vários NULL (CNPJ é opcional).
        builder.Property(c => c.Cnpj).HasMaxLength(14).IsFixedLength();
        builder.HasIndex(c => c.Cnpj).IsUnique();
        builder.Property(c => c.Description).HasColumnType(FieldLengths.LongTextColumnType);
        builder.Property(c => c.LogoFileName).HasMaxLength(100);
        builder.Property(c => c.Website).HasMaxLength(FieldLengths.Url);
        builder.Property(c => c.Phone).HasMaxLength(FieldLengths.Phone);
    }
}

internal sealed class EstablishmentConfiguration : IEntityTypeConfiguration<Establishment>
{
    public void Configure(EntityTypeBuilder<Establishment> builder)
    {
        builder.ToTable("Establishments", t =>
        {
            t.HasCheckConstraint("CK_Establishments_Latitude", "`Latitude` BETWEEN -90 AND 90");
            t.HasCheckConstraint("CK_Establishments_Longitude", "`Longitude` BETWEEN -180 AND 180");
        });
        builder.HasKey(e => e.Id);
        builder.Property(e => e.Name).HasMaxLength(FieldLengths.ShortText).IsRequired();
        builder.Property(e => e.ZipCode).HasMaxLength(8).IsFixedLength().IsRequired();
        builder.Property(e => e.Street).HasMaxLength(FieldLengths.ShortText).IsRequired();
        builder.Property(e => e.Number).HasMaxLength(20).IsRequired();
        builder.Property(e => e.Complement).HasMaxLength(100);
        builder.Property(e => e.Neighborhood).HasMaxLength(FieldLengths.City).IsRequired();
        builder.Property(e => e.City).HasMaxLength(FieldLengths.City).IsRequired();
        builder.Property(e => e.State).HasMaxLength(FieldLengths.State).IsFixedLength().IsRequired();

        // DECIMAL(9,6): 6 casas decimais ≈ 0,11 m de precisão.
        builder.Property(e => e.Latitude).HasPrecision(9, 6);
        builder.Property(e => e.Longitude).HasPrecision(9, 6);
        // Índice usado pelo pré-filtro geográfico (bounding box) da busca por raio.
        builder.HasIndex(e => new { e.Latitude, e.Longitude });

        builder.Ignore(e => e.HasValidCoordinates);

        builder.HasOne(e => e.Company)
            .WithMany(c => c.Establishments)
            .HasForeignKey(e => e.CompanyId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
