using VagaAqui.Application.Common.Exceptions;

namespace VagaAqui.Application.Files;

public sealed record FileKind(string Extension, string ContentType);

/// <summary>
/// Valida arquivos pelo conteúdo (assinatura binária), não pela extensão ou pelo Content-Type
/// informado pelo cliente, que podem ser falsificados.
/// </summary>
public static class FileValidation
{
    public const long MaxResumeBytes = 5 * 1024 * 1024;
    public const long MaxLogoBytes = 2 * 1024 * 1024;

    public static readonly FileKind Pdf = new(".pdf", "application/pdf");
    public static readonly FileKind Png = new(".png", "image/png");
    public static readonly FileKind Jpeg = new(".jpg", "image/jpeg");
    public static readonly FileKind Webp = new(".webp", "image/webp");

    /// <summary>Lê o início do arquivo, identifica o tipo e devolve o conteúdo em memória (posição 0).</summary>
    public static async Task<(FileKind Kind, MemoryStream Content)> ReadAndValidateAsync(
        UploadedFile file, long maxBytes, IReadOnlyCollection<FileKind> allowed, string field, CancellationToken cancellationToken)
    {
        if (file.Length <= 0)
        {
            throw new ValidationException(field, "O arquivo está vazio.");
        }

        if (file.Length > maxBytes)
        {
            throw new ValidationException(field, $"O arquivo deve ter no máximo {maxBytes / (1024 * 1024)} MB.");
        }

        var buffer = new MemoryStream();
        await file.Content.CopyToAsync(buffer, cancellationToken);
        if (buffer.Length > maxBytes)
        {
            throw new ValidationException(field, $"O arquivo deve ter no máximo {maxBytes / (1024 * 1024)} MB.");
        }

        var kind = Detect(buffer.GetBuffer().AsSpan(0, (int)Math.Min(buffer.Length, 16)));
        if (kind is null || !allowed.Contains(kind))
        {
            var names = string.Join(", ", allowed.Select(a => a.Extension.TrimStart('.').ToUpperInvariant()));
            throw new ValidationException(field, $"Formato de arquivo não permitido. Envie: {names}.");
        }

        buffer.Position = 0;
        return (kind, buffer);
    }

    public static FileKind? Detect(ReadOnlySpan<byte> header)
    {
        if (header.StartsWith("%PDF-"u8))
        {
            return Pdf;
        }

        if (header.StartsWith(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A }))
        {
            return Png;
        }

        if (header.StartsWith(new byte[] { 0xFF, 0xD8, 0xFF }))
        {
            return Jpeg;
        }

        if (header.Length >= 12 && header[..4].SequenceEqual("RIFF"u8) && header.Slice(8, 4).SequenceEqual("WEBP"u8))
        {
            return Webp;
        }

        return null;
    }

    public static string ContentTypeFor(string storedFileName) => Path.GetExtension(storedFileName).ToLowerInvariant() switch
    {
        ".pdf" => Pdf.ContentType,
        ".png" => Png.ContentType,
        ".jpg" => Jpeg.ContentType,
        ".webp" => Webp.ContentType,
        _ => "application/octet-stream",
    };

    /// <summary>Nome de arquivo seguro para exibição/download (sem caminhos nem caracteres de controle).</summary>
    public static string SanitizeFileName(string fileName, string fallback)
    {
        var name = Path.GetFileName(fileName ?? string.Empty);
        var invalid = Path.GetInvalidFileNameChars();
        name = new string(name.Where(c => !char.IsControl(c) && !invalid.Contains(c)).ToArray()).Trim();
        if (name.Length > 120)
        {
            name = name[^120..];
        }

        return string.IsNullOrWhiteSpace(name) ? fallback : name;
    }
}
