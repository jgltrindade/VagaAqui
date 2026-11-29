using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using VagaAqui.Domain.Entities;

namespace VagaAqui.Infrastructure.Configurations;

internal sealed class CategoryConfiguration : IEntityTypeConfiguration<Category>
{
    public void Configure(EntityTypeBuilder<Category> builder)
    {
        builder.ToTable("Categories");
        builder.HasKey(c => c.Id);
        builder.Property(c => c.Name).HasMaxLength(80).IsRequired();
        builder.Property(c => c.Slug).HasMaxLength(80).IsRequired();
        builder.Property(c => c.Icon).HasMaxLength(50).IsRequired();
        builder.HasIndex(c => c.Name).IsUnique();
        builder.HasIndex(c => c.Slug).IsUnique();

        // Dados de referência necessários em todos os ambientes: versionados via migration.
        builder.HasData(CategorySeed.All);
    }
}

internal sealed class JobConfiguration : IEntityTypeConfiguration<Job>
{
    public void Configure(EntityTypeBuilder<Job> builder)
    {
        builder.ToTable("Jobs", t =>
        {
            t.HasCheckConstraint(
                "CK_Jobs_SalaryRange",
                "`SalaryMin` IS NULL OR `SalaryMax` IS NULL OR `SalaryMin` <= `SalaryMax`");
            t.HasCheckConstraint(
                "CK_Jobs_SalaryPositive",
                "(`SalaryMin` IS NULL OR `SalaryMin` >= 0) AND (`SalaryMax` IS NULL OR `SalaryMax` >= 0)");
        });
        builder.HasKey(j => j.Id);
        builder.Property(j => j.Title).HasMaxLength(FieldLengths.ShortText).IsRequired();
        builder.Property(j => j.Description).HasColumnType(FieldLengths.LongTextColumnType).IsRequired();
        builder.Property(j => j.Responsibilities).HasColumnType(FieldLengths.LongTextColumnType).IsRequired();
        builder.Property(j => j.Requirements).HasColumnType(FieldLengths.LongTextColumnType).IsRequired();
        builder.Property(j => j.DesirableRequirements).HasColumnType(FieldLengths.LongTextColumnType);
        builder.Property(j => j.Benefits).HasColumnType(FieldLengths.LongTextColumnType);
        builder.Property(j => j.WorkSchedule).HasMaxLength(FieldLengths.ShortText).IsRequired();
        builder.Property(j => j.SalaryMin).HasPrecision(10, 2);
        builder.Property(j => j.SalaryMax).HasPrecision(10, 2);
        builder.Property(j => j.ContractType).IsRequired();
        builder.Property(j => j.ExperienceLevel).IsRequired();
        builder.Property(j => j.Status).IsRequired();

        // Filtro público: vagas publicadas e não expiradas.
        builder.HasIndex(j => new { j.Status, j.ApplicationDeadline });
        builder.HasIndex(j => j.PublishedAt);

        // Relacionamentos com Restrict: uma vaga com histórico não é apagada em cascata.
        builder.HasOne(j => j.Company)
            .WithMany(c => c.Jobs)
            .HasForeignKey(j => j.CompanyId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(j => j.Establishment)
            .WithMany(e => e.Jobs)
            .HasForeignKey(j => j.EstablishmentId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(j => j.Category)
            .WithMany(c => c.Jobs)
            .HasForeignKey(j => j.CategoryId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

internal sealed class JobApplicationConfiguration : IEntityTypeConfiguration<JobApplication>
{
    public void Configure(EntityTypeBuilder<JobApplication> builder)
    {
        builder.ToTable("Applications");
        builder.HasKey(a => a.Id);
        builder.Property(a => a.Message).HasMaxLength(1000);
        builder.Property(a => a.Status).IsRequired();

        // RN08: um candidato não pode se candidatar duas vezes à mesma vaga.
        builder.HasIndex(a => new { a.CandidateId, a.JobId }).IsUnique();
        builder.HasIndex(a => new { a.JobId, a.Status });

        builder.HasOne(a => a.Candidate)
            .WithMany(c => c.Applications)
            .HasForeignKey(a => a.CandidateId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(a => a.Job)
            .WithMany(j => j.Applications)
            .HasForeignKey(a => a.JobId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(a => a.Resume)
            .WithMany(r => r.Applications)
            .HasForeignKey(a => a.ResumeId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

internal sealed class GeocodeCacheEntryConfiguration : IEntityTypeConfiguration<GeocodeCacheEntry>
{
    public void Configure(EntityTypeBuilder<GeocodeCacheEntry> builder)
    {
        builder.ToTable("GeocodeCache");
        builder.HasKey(g => g.Id);
        builder.Property(g => g.QueryKey).HasMaxLength(64).IsFixedLength().IsRequired();
        builder.HasIndex(g => g.QueryKey).IsUnique();
        builder.Property(g => g.Query).HasMaxLength(500).IsRequired();
        builder.Property(g => g.ResultJson).HasColumnType("mediumtext").IsRequired();
    }
}
