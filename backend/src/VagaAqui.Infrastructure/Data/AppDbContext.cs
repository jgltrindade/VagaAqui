using Microsoft.EntityFrameworkCore;
using VagaAqui.Application.Interfaces;
using VagaAqui.Domain.Entities;
using VagaAqui.Domain.Enums;
using VagaAqui.Infrastructure.Data.Converters;

namespace VagaAqui.Infrastructure.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options), IAppDbContext
{
    public DbSet<User> Users => Set<User>();
    public DbSet<PasswordResetToken> PasswordResetTokens => Set<PasswordResetToken>();
    public DbSet<Candidate> Candidates => Set<Candidate>();
    public DbSet<Experience> Experiences => Set<Experience>();
    public DbSet<Education> Educations => Set<Education>();
    public DbSet<Skill> Skills => Set<Skill>();
    public DbSet<CandidateSkill> CandidateSkills => Set<CandidateSkill>();
    public DbSet<Resume> Resumes => Set<Resume>();
    public DbSet<Company> Companies => Set<Company>();
    public DbSet<Establishment> Establishments => Set<Establishment>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Job> Jobs => Set<Job>();
    public DbSet<JobApplication> Applications => Set<JobApplication>();
    public DbSet<Favorite> Favorites => Set<Favorite>();
    public DbSet<GeocodeCacheEntry> GeocodeCache => Set<GeocodeCacheEntry>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
    }

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        // Contorna a leitura de DateOnly no provider MySQL oficial (vale também para DateOnly?).
        configurationBuilder.Properties<DateOnly>().HaveConversion<DateOnlyConverter>().HaveColumnType("date");

        // Enums gravados como texto: banco legível e independente da ordem dos valores no código.
        configurationBuilder.Properties<UserRole>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<ContractType>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<ExperienceLevel>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<JobStatus>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<ApplicationStatus>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<EducationLevel>().HaveConversion<string>().HaveMaxLength(20);
    }
}
