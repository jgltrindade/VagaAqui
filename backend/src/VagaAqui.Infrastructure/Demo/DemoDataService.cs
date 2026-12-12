using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using VagaAqui.Infrastructure.Data;
using VagaAqui.Infrastructure.Data.Seed;
using VagaAqui.Infrastructure.Storage;

namespace VagaAqui.Infrastructure.Demo;

/// <summary>Prepara e restaura os dados do ambiente de demonstração.</summary>
public sealed class DemoDataService(
    AppDbContext db,
    DevelopmentDataSeeder seeder,
    IOptions<StorageOptions> storage,
    IHostEnvironment environment,
    ILogger<DemoDataService> logger)
{
    /// <summary>Aplica as migrations e cria os dados de exemplo que ainda não existem (idempotente).</summary>
    public async Task EnsureReadyAsync(CancellationToken cancellationToken = default)
    {
        await db.Database.MigrateAsync(cancellationToken);
        await seeder.SeedAsync(cancellationToken);
    }

    /// <summary>
    /// Volta ao estado inicial: recria o banco, apaga os arquivos enviados (currículos e logotipos) e
    /// insere de novo os dados de exemplo. Desfaz tudo o que os visitantes criaram, alteraram ou apagaram.
    /// </summary>
    public async Task ResetAsync(CancellationToken cancellationToken = default)
    {
        logger.LogWarning("Demonstração: restaurando os dados de exemplo (banco e arquivos enviados).");
        await db.Database.EnsureDeletedAsync(cancellationToken);
        ClearUploadedFiles();
        await EnsureReadyAsync(cancellationToken);
        logger.LogInformation("Demonstração: dados de exemplo restaurados.");
    }

    private void ClearUploadedFiles()
    {
        var root = Path.GetFullPath(Path.Combine(environment.ContentRootPath, storage.Value.RootPath));
        if (!Directory.Exists(root))
        {
            return;
        }

        // Apaga o conteúdo, não a pasta: em containers ela é um volume montado.
        foreach (var directory in Directory.EnumerateDirectories(root))
        {
            Directory.Delete(directory, recursive: true);
        }

        foreach (var file in Directory.EnumerateFiles(root))
        {
            File.Delete(file);
        }
    }
}
