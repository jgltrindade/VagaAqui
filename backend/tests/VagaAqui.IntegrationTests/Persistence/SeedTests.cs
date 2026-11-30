using System.Net;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using VagaAqui.Domain.Common;
using VagaAqui.Domain.Enums;
using VagaAqui.Infrastructure.Data.Seed;
using VagaAqui.IntegrationTests.Infrastructure;

namespace VagaAqui.IntegrationTests.Persistence;

public sealed class SeedTests(VagaAquiApiFactory factory) : IntegrationTestBase(factory)
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Seed_is_idempotent_and_creates_usable_accounts_and_valid_jobs()
    {
        await using var scope = Factory.Services.CreateAsyncScope();
        var seeder = scope.ServiceProvider.GetRequiredService<DevelopmentDataSeeder>();
        await seeder.SeedAsync(Ct);          // pode já ter rodado em outra execução da classe
        Assert.False(await seeder.SeedAsync(Ct));

        var seedJobs = await WithDbAsync(db => db.Jobs.Include(j => j.Establishment)
            .Where(j => j.Company.User.Email.EndsWith(DevelopmentDataSeeder.EmailDomain)).ToListAsync(Ct));

        Assert.True(seedJobs.Count >= 20);
        Assert.All(seedJobs, j => Assert.True(GeoCoordinate.IsValid(j.Establishment.Latitude, j.Establishment.Longitude)));
        Assert.Contains(seedJobs, j => j.Status == JobStatus.Draft);
        Assert.Contains(seedJobs, j => j.Status == JobStatus.Closed);
        Assert.Contains(seedJobs, j => j.Status == JobStatus.Published && j.ApplicationDeadline < DateOnly.FromDateTime(DateTime.UtcNow));

        var login = await CreateClient().LoginAsync($"candidata.ana{DevelopmentDataSeeder.EmailDomain}", DevelopmentDataSeeder.Password);
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
    }

    [Fact]
    public async Task Companies_added_to_the_seed_reach_databases_that_were_already_seeded()
    {
        var email = $"restaurante{DevelopmentDataSeeder.EmailDomain}";
        await using (var first = Factory.Services.CreateAsyncScope())
        {
            await first.ServiceProvider.GetRequiredService<DevelopmentDataSeeder>().SeedAsync(Ct);
        }

        // Simula um banco populado antes da ampliação do seed: a empresa (com estabelecimentos e vagas) ainda não existe.
        await WithDbAsync(async db =>
        {
            var company = await db.Companies.Include(c => c.User).Include(c => c.Establishments)
                .SingleAsync(c => c.User.Email == email, Ct);
            db.Jobs.RemoveRange(await db.Jobs.Where(j => j.CompanyId == company.Id).ToListAsync(Ct));
            db.Establishments.RemoveRange(company.Establishments);
            db.Companies.Remove(company);
            db.Users.Remove(company.User);
            await db.SaveChangesAsync(Ct);
        });
        var othersBefore = await WithDbAsync(db => db.Jobs.Where(j => j.Company.User.Email.EndsWith(DevelopmentDataSeeder.EmailDomain))
            .Select(j => new { j.Id, j.Title }).ToListAsync(Ct));

        await using var scope = Factory.Services.CreateAsyncScope();
        Assert.True(await scope.ServiceProvider.GetRequiredService<DevelopmentDataSeeder>().SeedAsync(Ct));

        var restored = await WithDbAsync(db => db.Jobs.Where(j => j.Company.User.Email == email).Select(j => j.Title).ToListAsync(Ct));
        var othersAfter = await WithDbAsync(db => db.Jobs.Where(j => j.Company.User.Email.EndsWith(DevelopmentDataSeeder.EmailDomain) && j.Company.User.Email != email)
            .Select(j => new { j.Id, j.Title }).ToListAsync(Ct));
        Assert.Contains("Chef de cozinha", restored);
        Assert.Equal(othersBefore.OrderBy(j => j.Id), othersAfter.OrderBy(j => j.Id)); // nada duplicado nem alterado
    }

    [Fact]
    public async Task Sample_applications_are_added_to_databases_seeded_before_stage_6()
    {
        await using (var first = Factory.Services.CreateAsyncScope())
        {
            await first.ServiceProvider.GetRequiredService<DevelopmentDataSeeder>().SeedAsync(Ct);
        }

        // Simula um banco que recebeu o seed antigo (sem candidaturas), num contexto novo e sem entidades em memória.
        await WithDbAsync(async db =>
        {
            var seeded = db.Applications.Where(a => a.Candidate.User.Email.EndsWith(DevelopmentDataSeeder.EmailDomain));
            db.Applications.RemoveRange(await seeded.ToListAsync(Ct));
            await db.SaveChangesAsync(Ct);
        });

        await using var scope = Factory.Services.CreateAsyncScope();
        var created = await scope.ServiceProvider.GetRequiredService<DevelopmentDataSeeder>().SeedAsync(Ct);

        Assert.True(created);
        var count = await WithDbAsync(db => db.Applications.CountAsync(a => a.Candidate.User.Email.EndsWith(DevelopmentDataSeeder.EmailDomain), Ct));
        Assert.Equal(6, count);
    }
}
