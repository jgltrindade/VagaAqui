using Microsoft.EntityFrameworkCore;
using VagaAqui.Infrastructure.Data;
using VagaAqui.Infrastructure.Data.Seed;

namespace VagaAqui.API.Extensions;

/// <summary>
/// Comandos de manutenção executados pela linha de comando, sem subir o servidor HTTP:
/// <c>dotnet run -- --migrate</c> aplica as migrations pendentes;
/// <c>dotnet run -- --seed</c> aplica as migrations e insere os dados fictícios de desenvolvimento.
/// </summary>
public static class DatabaseCommands
{
    public const string MigrateArg = "--migrate";
    public const string SeedArg = "--seed";

    /// <returns><c>true</c> se um comando foi executado e a aplicação deve encerrar.</returns>
    public static async Task<bool> TryRunAsync(this WebApplication app, string[] args)
    {
        var migrate = args.Contains(MigrateArg, StringComparer.OrdinalIgnoreCase);
        var seed = args.Contains(SeedArg, StringComparer.OrdinalIgnoreCase);
        if (!migrate && !seed)
        {
            return false;
        }

        await using var scope = app.Services.CreateAsyncScope();
        var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("DatabaseCommands");
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var pending = (await db.Database.GetPendingMigrationsAsync()).ToList();
        logger.LogInformation("Aplicando {Count} migration(s) pendente(s): {Migrations}",
            pending.Count, pending.Count == 0 ? "nenhuma" : string.Join(", ", pending));
        await db.Database.MigrateAsync();
        logger.LogInformation("Banco de dados atualizado.");

        if (seed)
        {
            if (!app.Environment.IsDevelopment())
            {
                logger.LogError("O seed de dados fictícios só pode ser executado no ambiente Development.");
                return true;
            }

            await scope.ServiceProvider.GetRequiredService<DevelopmentDataSeeder>().SeedAsync();
        }

        return true;
    }
}
