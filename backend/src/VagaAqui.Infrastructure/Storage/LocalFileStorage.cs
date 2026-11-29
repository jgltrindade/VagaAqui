using System.Text.RegularExpressions;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using VagaAqui.Application.Files;

namespace VagaAqui.Infrastructure.Storage;

public sealed class StorageOptions
{
    public const string SectionName = "Storage";

    /// <summary>Pasta raiz (absoluta ou relativa ao diretório da API). Fica fora do wwwroot.</summary>
    public string RootPath { get; set; } = "storage";
}

/// <summary>
/// Armazenamento em disco local. Os nomes são sempre GUIDs gerados pelo servidor, o que impede
/// path traversal e colisões; o nome original do arquivo fica apenas no banco.
/// </summary>
internal sealed partial class LocalFileStorage(IOptions<StorageOptions> options, IHostEnvironment environment) : IFileStorage
{
    private readonly string _root = Path.GetFullPath(Path.Combine(environment.ContentRootPath, options.Value.RootPath));

    public async Task<string> SaveAsync(FileCategory category, Stream content, string extension, CancellationToken cancellationToken)
    {
        if (!AllowedExtension().IsMatch(extension))
        {
            throw new ArgumentException("Extensão inválida.", nameof(extension));
        }

        var directory = DirectoryFor(category);
        Directory.CreateDirectory(directory);

        var storedName = $"{Guid.NewGuid():N}{extension}";
        await using var output = new FileStream(
            Path.Combine(directory, storedName), FileMode.CreateNew, FileAccess.Write, FileShare.None, 81920, useAsync: true);
        await content.CopyToAsync(output, cancellationToken);
        return storedName;
    }

    public Task<Stream?> OpenReadAsync(FileCategory category, string storedFileName, CancellationToken cancellationToken)
    {
        var path = PathFor(category, storedFileName);
        Stream? stream = path is not null && File.Exists(path)
            ? new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read, 81920, useAsync: true)
            : null;
        return Task.FromResult(stream);
    }

    public Task DeleteAsync(FileCategory category, string storedFileName, CancellationToken cancellationToken)
    {
        var path = PathFor(category, storedFileName);
        if (path is not null && File.Exists(path))
        {
            File.Delete(path);
        }

        return Task.CompletedTask;
    }

    private string DirectoryFor(FileCategory category) =>
        Path.Combine(_root, category == FileCategory.Resume ? "resumes" : "logos");

    private string? PathFor(FileCategory category, string storedFileName) =>
        StoredName().IsMatch(storedFileName) ? Path.Combine(DirectoryFor(category), storedFileName) : null;

    [GeneratedRegex(@"^[0-9a-f]{32}\.(pdf|png|jpg|webp)$")]
    private static partial Regex StoredName();

    [GeneratedRegex(@"^\.(pdf|png|jpg|webp)$")]
    private static partial Regex AllowedExtension();
}
