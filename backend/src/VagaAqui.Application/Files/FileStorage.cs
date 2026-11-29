namespace VagaAqui.Application.Files;

/// <summary>Áreas de armazenamento. Currículos são privados; logotipos são servidos publicamente.</summary>
public enum FileCategory
{
    Resume,
    Logo,
}

/// <summary>Arquivo enviado pelo usuário, independente do framework web.</summary>
public sealed record UploadedFile(string FileName, long Length, Stream Content);

public sealed record StoredFile(Stream Content, string ContentType, string DownloadName);

/// <summary>
/// Armazenamento de arquivos enviados. A implementação local grava fora da área pública
/// do servidor; pode ser trocada por armazenamento em nuvem sem alterar os serviços.
/// </summary>
public interface IFileStorage
{
    /// <summary>Grava o conteúdo com nome aleatório e retorna o nome gerado.</summary>
    Task<string> SaveAsync(FileCategory category, Stream content, string extension, CancellationToken cancellationToken);

    Task<Stream?> OpenReadAsync(FileCategory category, string storedFileName, CancellationToken cancellationToken);

    Task DeleteAsync(FileCategory category, string storedFileName, CancellationToken cancellationToken);
}
