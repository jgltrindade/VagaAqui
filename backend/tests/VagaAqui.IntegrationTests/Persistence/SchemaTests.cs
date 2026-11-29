using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using VagaAqui.Domain.Entities;
using VagaAqui.Domain.Enums;
using VagaAqui.IntegrationTests.Infrastructure;

namespace VagaAqui.IntegrationTests.Persistence;

/// <summary>
/// Valida o mapeamento no MySQL real com o provider oficial (risco R1 do planejamento):
/// tipos (DateOnly, decimal, enums como texto), constraints e índices únicos.
/// </summary>
public sealed class SchemaTests(VagaAquiApiFactory factory) : IntegrationTestBase(factory)
{
    [Fact]
    public async Task Health_endpoint_reports_database_up()
    {
        var response = await CreateClient().GetAsync("/api/health", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<Dictionary<string, string>>(TestContext.Current.CancellationToken);
        Assert.Equal("up", body!["database"]);
    }

    [Fact]
    public async Task Categories_are_seeded_by_migration()
    {
        var count = await WithDbAsync(db => db.Categories.CountAsync(TestContext.Current.CancellationToken));

        Assert.True(count >= 10);
    }

    [Fact]
    public async Task Job_graph_round_trips_with_dates_decimals_and_enums()
    {
        var deadline = new DateOnly(2030, 12, 31);
        var jobId = await WithDbAsync(async db =>
        {
            var job = NewJob(await NewEstablishmentAsync(db), salaryMin: 2500.50m, salaryMax: 3800m, deadline);
            db.Jobs.Add(job);
            await db.SaveChangesAsync(TestContext.Current.CancellationToken);
            return job.Id;
        });

        var loaded = await WithDbAsync(db => db.Jobs.AsNoTracking()
            .Include(j => j.Establishment)
            .SingleAsync(j => j.Id == jobId, TestContext.Current.CancellationToken));

        Assert.Equal(deadline, loaded.ApplicationDeadline);
        Assert.Equal(2500.50m, loaded.SalaryMin);
        Assert.Equal(ContractType.Clt, loaded.ContractType);
        Assert.Equal(JobStatus.Draft, loaded.Status);
        Assert.Equal(-27.595123m, loaded.Establishment.Latitude);
        Assert.NotEqual(default, loaded.CreatedAt);
    }

    [Fact]
    public async Task DateOnly_filters_are_translated_and_nullable_dates_round_trip()
    {
        var ct = TestContext.Current.CancellationToken;
        var (expiredId, openId) = await WithDbAsync(async db =>
        {
            var establishment = await NewEstablishmentAsync(db);
            var expired = NewJob(establishment, null, null, new DateOnly(2020, 1, 10));
            var open = NewJob(establishment, null, null, new DateOnly(2031, 6, 30));
            db.Jobs.AddRange(expired, open);

            var candidate = new Candidate
            {
                FullName = "Candidata Datas",
                User = new User { Email = $"datas-{Guid.NewGuid():N}@teste.dev", PasswordHash = "x", Role = UserRole.Candidate },
                Experiences =
                [
                    new Experience { CompanyName = "Atual", Position = "Atendente", StartDate = new DateOnly(2024, 3, 1) },
                    new Experience
                    {
                        CompanyName = "Anterior", Position = "Caixa",
                        StartDate = new DateOnly(2021, 1, 4), EndDate = new DateOnly(2023, 12, 22),
                    },
                ],
            };
            db.Candidates.Add(candidate);
            await db.SaveChangesAsync(ct);
            return (expired.Id, open.Id);
        });

        var today = new DateOnly(2026, 11, 28);
        var notExpiredIds = await WithDbAsync(db => db.Jobs
            .Where(j => (j.Id == expiredId || j.Id == openId) && j.ApplicationDeadline >= today)
            .Select(j => j.Id)
            .ToListAsync(ct));
        var endDates = await WithDbAsync(db => db.Experiences
            .Where(e => e.Candidate.FullName == "Candidata Datas")
            .OrderBy(e => e.StartDate)
            .Select(e => e.EndDate)
            .ToListAsync(ct));

        Assert.Equal([openId], notExpiredIds);
        Assert.Equal([new DateOnly(2023, 12, 22), null], endDates);
    }

    [Fact]
    public async Task Database_rejects_salary_min_greater_than_max()
    {
        await WithDbAsync(async db =>
        {
            var job = NewJob(await NewEstablishmentAsync(db), salaryMin: 5000m, salaryMax: 1000m, new DateOnly(2030, 1, 1));
            db.Jobs.Add(job);

            await Assert.ThrowsAnyAsync<DbUpdateException>(() => db.SaveChangesAsync(TestContext.Current.CancellationToken));
        });
    }

    [Fact]
    public async Task Database_rejects_duplicate_application_for_same_job()
    {
        await WithDbAsync(async db =>
        {
            var job = NewJob(await NewEstablishmentAsync(db), null, null, new DateOnly(2030, 1, 1));
            var candidate = new Candidate
            {
                FullName = "Candidato Teste",
                User = new User { Email = $"cand-{Guid.NewGuid():N}@teste.dev", PasswordHash = "x", Role = UserRole.Candidate },
            };
            db.AddRange(job, candidate);
            await db.SaveChangesAsync(TestContext.Current.CancellationToken);

            var now = DateTime.UtcNow;
            db.Applications.Add(new JobApplication { CandidateId = candidate.Id, JobId = job.Id, AppliedAt = now, StatusUpdatedAt = now });
            await db.SaveChangesAsync(TestContext.Current.CancellationToken);

            db.Applications.Add(new JobApplication { CandidateId = candidate.Id, JobId = job.Id, AppliedAt = now, StatusUpdatedAt = now });
            await Assert.ThrowsAnyAsync<DbUpdateException>(() => db.SaveChangesAsync(TestContext.Current.CancellationToken));
        });
    }

    private static async Task<Establishment> NewEstablishmentAsync(VagaAqui.Infrastructure.Data.AppDbContext db)
    {
        var company = new Company
        {
            LegalName = "Empresa Teste Ltda",
            TradeName = "Empresa Teste",
            User = new User { Email = $"empresa-{Guid.NewGuid():N}@teste.dev", PasswordHash = "x", Role = UserRole.Company },
        };
        var establishment = new Establishment
        {
            Company = company,
            Name = "Matriz",
            ZipCode = "88010000",
            Street = "Rua Felipe Schmidt",
            Number = "100",
            Neighborhood = "Centro",
            City = "Florianópolis",
            State = "SC",
            Latitude = -27.595123m,
            Longitude = -48.548456m,
        };
        db.Establishments.Add(establishment);
        await db.SaveChangesAsync(TestContext.Current.CancellationToken);
        return establishment;
    }

    private static Job NewJob(Establishment establishment, decimal? salaryMin, decimal? salaryMax, DateOnly deadline) => new()
    {
        CompanyId = establishment.CompanyId,
        EstablishmentId = establishment.Id,
        CategoryId = 1,
        Title = "Assistente Administrativo",
        Description = "Descrição",
        Responsibilities = "Responsabilidades",
        Requirements = "Requisitos",
        WorkSchedule = "44h semanais",
        ContractType = ContractType.Clt,
        ExperienceLevel = ExperienceLevel.Junior,
        SalaryMin = salaryMin,
        SalaryMax = salaryMax,
        ApplicationDeadline = deadline,
    };
}
