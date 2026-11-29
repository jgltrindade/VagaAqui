using Microsoft.EntityFrameworkCore;
using VagaAqui.Domain.Entities;

namespace VagaAqui.Application.Interfaces;

/// <summary>
/// Acesso à persistência usado pelos serviços de aplicação. Implementado pela Infrastructure
/// (EF Core + MySQL). Dispensa repositórios genéricos: os serviços consultam via LINQ.
/// </summary>
public interface IAppDbContext
{
    DbSet<User> Users { get; }
    DbSet<PasswordResetToken> PasswordResetTokens { get; }
    DbSet<Candidate> Candidates { get; }
    DbSet<Experience> Experiences { get; }
    DbSet<Education> Educations { get; }
    DbSet<Skill> Skills { get; }
    DbSet<CandidateSkill> CandidateSkills { get; }
    DbSet<Resume> Resumes { get; }
    DbSet<Company> Companies { get; }
    DbSet<Establishment> Establishments { get; }
    DbSet<Category> Categories { get; }
    DbSet<Job> Jobs { get; }
    DbSet<JobApplication> Applications { get; }
    DbSet<Favorite> Favorites { get; }
    DbSet<GeocodeCacheEntry> GeocodeCache { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
