using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using VagaAqui.API.Controllers;
using VagaAqui.Infrastructure.Data.Seed;
using VagaAqui.Infrastructure.Demo;
using VagaAqui.Infrastructure.Storage;
using VagaAqui.IntegrationTests.Infrastructure;

namespace VagaAqui.IntegrationTests.Demo;

/// <summary>Ambiente público de demonstração (Demo:Enabled).</summary>
public sealed class DemoModeTests(VagaAquiApiFactory factory) : IntegrationTestBase(factory)
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private Microsoft.AspNetCore.Mvc.Testing.WebApplicationFactory<Program> DemoApi() =>
        Factory.WithWebHostBuilder(b => b.UseSetting("Demo:Enabled", "true").UseSetting("Demo:ResetHour", "4"));

    [Fact]
    public async Task Demo_info_is_disabled_by_default()
    {
        var info = await CreateClient().GetFromJsonAsync<DemoInfo>("/api/demo", ApiTestClient.Json, Ct);

        Assert.False(info!.Enabled);
        Assert.Empty(info.Accounts);
    }

    [Fact]
    public async Task Demo_mode_prepares_sample_data_and_exposes_accounts_that_can_sign_in()
    {
        await using var demo = DemoApi();
        var client = demo.CreateClient();

        var info = await client.GetFromJsonAsync<DemoInfo>("/api/demo", ApiTestClient.Json, Ct);

        Assert.True(info!.Enabled);
        Assert.Equal(4, info.ResetHour);
        Assert.Equal(["Candidate", "Company"], info.Accounts.Select(a => a.Role).Order());
        foreach (var account in info.Accounts)
        {
            var login = await client.LoginAsync(account.Email, account.Password);
            Assert.Equal(HttpStatusCode.OK, login.StatusCode);
        }
    }

    [Fact]
    public async Task Reset_recreates_the_database_with_only_the_sample_data_and_clears_uploads()
    {
        await using var demo = DemoApi();
        demo.CreateClient(); // sobe a aplicação (e prepara os dados da demonstração)

        // Um "visitante" cria uma empresa e um arquivo enviado.
        var visitor = await Factory.NewCompanyAsync();
        var storage = demo.Services.GetRequiredService<IOptions<StorageOptions>>().Value.RootPath;
        var root = Path.GetFullPath(Path.Combine(demo.Services.GetRequiredService<IHostEnvironment>().ContentRootPath, storage));
        Directory.CreateDirectory(Path.Combine(root, "logos"));
        await File.WriteAllTextAsync(Path.Combine(root, "logos", "visitante.png"), "x", Ct);

        await using (var scope = demo.Services.CreateAsyncScope())
        {
            await scope.ServiceProvider.GetRequiredService<DemoDataService>().ResetAsync(Ct);
        }

        var visitorStillExists = await WithDbAsync(db => db.Users.AnyAsync(u => u.Email == visitor.Auth.User.Email, Ct));
        var sampleJobs = await WithDbAsync(db => db.Jobs.CountAsync(j => j.Company.User.Email.EndsWith(DevelopmentDataSeeder.EmailDomain), Ct));
        Assert.False(visitorStillExists);
        Assert.True(sampleJobs >= 20);
        Assert.Empty(Directory.EnumerateFileSystemEntries(root));
    }
}
