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
}
