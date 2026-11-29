using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using VagaAqui.Application.Geocoding;
using VagaAqui.Application.Interfaces;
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

    public const string FrontendBaseUrl = "http://frontend.test";
    public const string JwtIssuer = "VagaAqui.Api";
    public const string JwtAudience = "VagaAqui.Web";

    /// <summary>Chave de assinatura gerada a cada execução (nunca versionada).</summary>
    public static readonly string JwtSigningKey = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(48));

    /// <summary>E-mails "enviados" pela API durante os testes.</summary>
    public FakeEmailSender Emails { get; } = new();

    /// <summary>Geocodificação simulada (nenhuma chamada ao Nominatim nos testes).</summary>
    public FakeGeocodingProvider Geocoding { get; } = new();

    /// <summary>Pasta temporária para currículos e logotipos, apagada ao final.</summary>
    public string StorageRoot { get; } = Path.Combine(Path.GetTempPath(), $"vagaaqui-tests-{Guid.NewGuid():N}");

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting("Storage:RootPath", StorageRoot);
        builder.UseSetting("RateLimiting:GeocodingPermitLimit", "10000");
        builder.UseSetting("RateLimiting:SearchPermitLimit", "10000");
        builder.UseEnvironment("Testing");
        builder.UseSetting("ConnectionStrings:Default", ConnectionString ?? "server=unconfigured;database=vagaaqui_test");
        builder.UseSetting("Cors:AllowedOrigins:0", "http://localhost:4200");
        builder.UseSetting("App:FrontendBaseUrl", FrontendBaseUrl);
        builder.UseSetting("Jwt:Issuer", JwtIssuer);
        builder.UseSetting("Jwt:Audience", JwtAudience);
        builder.UseSetting("Jwt:SigningKey", JwtSigningKey);
        // Limites altos: todos os testes compartilham o mesmo "IP". O teste de 429 reduz o limite localmente.
        builder.UseSetting("RateLimiting:AuthPermitLimit", "10000");
        builder.UseSetting("RateLimiting:PasswordResetPermitLimit", "10000");

        builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<IEmailSender>();
            services.AddSingleton<IEmailSender>(Emails);
            services.RemoveAll<IGeocodingProvider>();
            services.AddSingleton<IGeocodingProvider>(Geocoding);
        });
    }

    public override async ValueTask DisposeAsync()
    {
        await base.DisposeAsync();
        if (Directory.Exists(StorageRoot))
        {
            Directory.Delete(StorageRoot, recursive: true);
        }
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
