using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using VagaAqui.Infrastructure.Data;
using VagaAqui.Infrastructure.Data.Seed;
using VagaAqui.Infrastructure.Demo;

namespace VagaAqui.API.Extensions;

/// <summary>
/// Comandos de manutenção executados pela linha de comando, sem subir o servidor HTTP:
/// <c>dotnet run -- --migrate</c> aplica as migrations pendentes;
/// <c>dotnet run -- --seed</c> aplica as migrations e insere os dados fictícios (Development ou demonstração);
/// <c>--reset-demo</c> restaura agora os dados da demonstração (somente com Demo:Enabled).
/// </summary>
public static class DatabaseCommands
{
    public const string MigrateArg = "--migrate";
    public const string SeedArg = "--seed";
    public const string ResetDemoArg = "--reset-demo";

    /// <returns><c>true</c> se um comando foi executado e a aplicação deve encerrar.</returns>
    public static async Task<bool> TryRunAsync(this WebApplication app, string[] args)
    {
        var migrate = args.Contains(MigrateArg, StringComparer.OrdinalIgnoreCase);
        var seed = args.Contains(SeedArg, StringComparer.OrdinalIgnoreCase);
        var resetDemo = args.Contains(ResetDemoArg, StringComparer.OrdinalIgnoreCase);
        if (!migrate && !seed && !resetDemo)
        {
            return false;
        }

        await using var scope = app.Services.CreateAsyncScope();
        var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("DatabaseCommands");
        var demoEnabled = scope.ServiceProvider.GetRequiredService<IOptions<DemoOptions>>().Value.Enabled;

        if (resetDemo)
        {
            if (!demoEnabled)
            {
                logger.LogError("--reset-demo só pode ser executado com Demo:Enabled=true (apaga e recria o banco).");
                return true;
            }

            await scope.ServiceProvider.GetRequiredService<DemoDataService>().ResetAsync();
            return true;
        }

        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var pending = (await db.Database.GetPendingMigrationsAsync()).ToList();
        logger.LogInformation("Aplicando {Count} migration(s) pendente(s): {Migrations}",
            pending.Count, pending.Count == 0 ? "nenhuma" : string.Join(", ", pending));
        await db.Database.MigrateAsync();
        logger.LogInformation("Banco de dados atualizado.");

        if (seed)
        {
            if (!app.Environment.IsDevelopment() && !demoEnabled)
            {
                logger.LogError("O seed de dados fictícios só pode ser executado em Development ou com Demo:Enabled=true.");
                return true;
            }

            await scope.ServiceProvider.GetRequiredService<DevelopmentDataSeeder>().SeedAsync();
        }

        return true;
    }

    /// <summary>Na demonstração, deixa banco e dados de exemplo prontos antes de atender requisições.</summary>
    public static async Task PrepareDemoAsync(this WebApplication app)
    {
        if (!app.Services.GetRequiredService<IOptions<DemoOptions>>().Value.Enabled)
        {
            return;
        }

        await using var scope = app.Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<DemoDataService>().EnsureReadyAsync();
    }
}
