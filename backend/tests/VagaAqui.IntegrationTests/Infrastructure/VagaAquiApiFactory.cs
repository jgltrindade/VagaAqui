using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using VagaAqui.Infrastructure.Data;

namespace VagaAqui.IntegrationTests.Infrastructure;

/// <summary>
/// Sobe a API em memória apontando para um banco MySQL real e exclusivo de testes,
/// recriado (drop + migrations) uma vez por execução.
/// </summary>
/// <remarks>
/// Connection string lida de <c>ConnectionStrings:Test</c> (user-secrets deste projeto) ou da variável
/// de ambiente <c>VAGAAQUI_TEST_CONNECTION</c>. Sem ela, os testes de integração são ignorados (skip).
/// Por segurança, o nome do banco precisa conter "test".
/// </remarks>
public sealed class VagaAquiApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    public static readonly string? ConnectionString = ResolveConnectionString();

    public static string SkipReason =>
        "Banco de testes não configurado. Defina ConnectionStrings:Test (user-secrets do projeto de testes) " +
        "ou a variável VAGAAQUI_TEST_CONNECTION. Veja o README.";

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseSetting("ConnectionStrings:Default", ConnectionString ?? "server=unconfigured;database=vagaaqui_test");
        builder.UseSetting("Cors:AllowedOrigins:0", "http://localhost:4200");
    }

    public async ValueTask InitializeAsync()
    {
        if (ConnectionString is null)
        {
            return;
        }

        await using var scope = Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var databaseName = db.Database.GetDbConnection().Database;
        if (!databaseName.Contains("test", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException(
                $"O banco de testes deve conter 'test' no nome (atual: '{databaseName}'). Ele é apagado a cada execução.");
        }

        await db.Database.EnsureDeletedAsync();
        await db.Database.MigrateAsync();
    }

    private static string? ResolveConnectionString()
    {
        var configuration = new ConfigurationBuilder()
            .AddUserSecrets<VagaAquiApiFactory>(optional: true)
            .AddEnvironmentVariables()
            .Build();

        var value = configuration["VAGAAQUI_TEST_CONNECTION"] ?? configuration.GetConnectionString("Test");
        return string.IsNullOrWhiteSpace(value) ? null : value;
    }
}

[CollectionDefinition(Name)]
public sealed class ApiCollection : ICollectionFixture<VagaAquiApiFactory>
{
    public const string Name = "API";
}
