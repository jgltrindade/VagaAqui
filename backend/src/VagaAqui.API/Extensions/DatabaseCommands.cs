using Microsoft.EntityFrameworkCore;
using VagaAqui.Infrastructure.Data;

namespace VagaAqui.API.Extensions;

/// <summary>
/// Comandos de manutenção executados pela linha de comando, sem subir o servidor HTTP:
/// <c>dotnet run -- --migrate</c> aplica as migrations pendentes.
/// </summary>
public static class DatabaseCommands
{
    public const string MigrateArg = "--migrate";

    /// <returns><c>true</c> se um comando foi executado e a aplicação deve encerrar.</returns>
    public static async Task<bool> TryRunAsync(this WebApplication app, string[] args)
    {
        if (!args.Contains(MigrateArg, StringComparer.OrdinalIgnoreCase))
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

        return true;
    }
}
