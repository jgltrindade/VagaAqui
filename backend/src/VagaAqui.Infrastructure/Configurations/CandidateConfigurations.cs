using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using VagaAqui.Domain.Entities;

namespace VagaAqui.Infrastructure.Configurations;

internal sealed class CandidateConfiguration : IEntityTypeConfiguration<Candidate>
{
    public void Configure(EntityTypeBuilder<Candidate> builder)
    {
        builder.ToTable("Candidates");
        builder.HasKey(c => c.Id);
        builder.HasIndex(c => c.UserId).IsUnique();
        builder.Property(c => c.FullName).HasMaxLength(FieldLengths.PersonName).IsRequired();
        builder.Property(c => c.Phone).HasMaxLength(FieldLengths.Phone);
        builder.Property(c => c.City).HasMaxLength(FieldLengths.City);
        builder.Property(c => c.State).HasMaxLength(FieldLengths.State).IsFixedLength();
        builder.Property(c => c.ProfessionalSummary).HasColumnType(FieldLengths.LongTextColumnType);
    }
}

internal sealed class ExperienceConfiguration : IEntityTypeConfiguration<Experience>
{
    public void Configure(EntityTypeBuilder<Experience> builder)
    {
        builder.ToTable("Experiences");
        builder.HasKey(e => e.Id);
        builder.Property(e => e.CompanyName).HasMaxLength(FieldLengths.ShortText).IsRequired();
        builder.Property(e => e.Position).HasMaxLength(FieldLengths.ShortText).IsRequired();
        builder.Property(e => e.Description).HasColumnType(FieldLengths.LongTextColumnType);

        builder.HasOne(e => e.Candidate)
            .WithMany(c => c.Experiences)
            .HasForeignKey(e => e.CandidateId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class EducationConfiguration : IEntityTypeConfiguration<Education>
{
    public void Configure(EntityTypeBuilder<Education> builder)
    {
        builder.ToTable("Educations");
        builder.HasKey(e => e.Id);
        builder.Property(e => e.Institution).HasMaxLength(FieldLengths.ShortText).IsRequired();
        builder.Property(e => e.Course).HasMaxLength(FieldLengths.ShortText).IsRequired();
        builder.Property(e => e.Level).IsRequired();

        builder.HasOne(e => e.Candidate)
            .WithMany(c => c.Educations)
            .HasForeignKey(e => e.CandidateId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class SkillConfiguration : IEntityTypeConfiguration<Skill>
{
    public void Configure(EntityTypeBuilder<Skill> builder)
    {
        builder.ToTable("Skills");
        builder.HasKey(s => s.Id);
        builder.Property(s => s.Name).HasMaxLength(60).IsRequired();
        builder.Property(s => s.NormalizedName).HasMaxLength(60).IsRequired();
        builder.HasIndex(s => s.NormalizedName).IsUnique();
    }
}

internal sealed class CandidateSkillConfiguration : IEntityTypeConfiguration<CandidateSkill>
{
    public void Configure(EntityTypeBuilder<CandidateSkill> builder)
    {
        builder.ToTable("CandidateSkills");
        builder.HasKey(cs => new { cs.CandidateId, cs.SkillId });

        builder.HasOne(cs => cs.Candidate)
            .WithMany(c => c.Skills)
            .HasForeignKey(cs => cs.CandidateId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(cs => cs.Skill)
            .WithMany(s => s.Candidates)
            .HasForeignKey(cs => cs.SkillId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class ResumeConfiguration : IEntityTypeConfiguration<Resume>
{
    public void Configure(EntityTypeBuilder<Resume> builder)
    {
        builder.ToTable("Resumes");
        builder.HasKey(r => r.Id);
        builder.Property(r => r.OriginalFileName).HasMaxLength(FieldLengths.FileName).IsRequired();
        builder.Property(r => r.StoredFileName).HasMaxLength(100).IsRequired();
        builder.HasIndex(r => r.StoredFileName).IsUnique();
        builder.HasIndex(r => new { r.CandidateId, r.IsCurrent });

        builder.HasOne(r => r.Candidate)
            .WithMany(c => c.Resumes)
            .HasForeignKey(r => r.CandidateId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class FavoriteConfiguration : IEntityTypeConfiguration<Favorite>
{
    public void Configure(EntityTypeBuilder<Favorite> builder)
    {
        builder.ToTable("Favorites");
        builder.HasKey(f => new { f.CandidateId, f.JobId });

        builder.HasOne(f => f.Candidate)
            .WithMany(c => c.Favorites)
            .HasForeignKey(f => f.CandidateId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(f => f.Job)
            .WithMany(j => j.Favorites)
            .HasForeignKey(f => f.JobId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
