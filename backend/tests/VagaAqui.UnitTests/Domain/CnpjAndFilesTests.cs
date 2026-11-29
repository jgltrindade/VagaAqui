using System.Text;
using VagaAqui.Application.Common.Exceptions;
using VagaAqui.Application.Files;
using VagaAqui.Application.Geocoding;
using VagaAqui.Domain.Common;

namespace VagaAqui.UnitTests.Domain;

public sealed class CnpjTests
{
    [Theory]
    [InlineData("11.222.333/0001-81", true)]
    [InlineData("11222333000181", true)]
    [InlineData("11.444.777/0001-61", true)]
    [InlineData("11.222.333/0001-80", false)]
    [InlineData("00.000.000/0000-00", false)]
    [InlineData("123", false)]
    [InlineData(null, false)]
    public void Validates_check_digits(string? value, bool expected)
    {
        Assert.Equal(expected, Cnpj.IsValid(value));
    }
}

public sealed class FileValidationTests
{
    [Fact]
    public void Detects_types_by_signature_not_by_name()
    {
        Assert.Equal(FileValidation.Pdf, FileValidation.Detect("%PDF-1.7"u8));
        Assert.Equal(FileValidation.Png, FileValidation.Detect([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]));
        Assert.Equal(FileValidation.Jpeg, FileValidation.Detect([0xFF, 0xD8, 0xFF, 0xE0]));
        Assert.Equal(FileValidation.Webp, FileValidation.Detect("RIFF\0\0\0\0WEBPVP8 "u8));
        Assert.Null(FileValidation.Detect("<html>"u8));
    }

    [Fact]
    public async Task Rejects_files_over_the_limit_or_of_wrong_type()
    {
        var big = new UploadedFile("cv.pdf", FileValidation.MaxResumeBytes + 1, new MemoryStream());
        var html = new UploadedFile("cv.pdf", 6, new MemoryStream(Encoding.ASCII.GetBytes("<html>")));
        var ct = TestContext.Current.CancellationToken;

        await Assert.ThrowsAsync<ValidationException>(() =>
            FileValidation.ReadAndValidateAsync(big, FileValidation.MaxResumeBytes, [FileValidation.Pdf], "file", ct));
        await Assert.ThrowsAsync<ValidationException>(() =>
            FileValidation.ReadAndValidateAsync(html, FileValidation.MaxResumeBytes, [FileValidation.Pdf], "file", ct));
    }

    [Theory]
    [InlineData("../../etc/passwd.pdf", "passwd.pdf")]
    [InlineData("C:\\Users\\ana\\cv.pdf", "cv.pdf")]
    [InlineData("", "curriculo.pdf")]
    public void Sanitizes_file_names(string input, string expected)
    {
        var sanitized = FileValidation.SanitizeFileName(input, "curriculo.pdf");

        Assert.EndsWith(expected, sanitized);
        Assert.DoesNotContain("/", sanitized);
        Assert.DoesNotContain("..", sanitized);
    }

    [Fact]
    public void Geocoding_cache_key_normalization_ignores_case_and_spacing()
    {
        Assert.Equal(
            CachedGeocodingService.Normalize("Rua   Felipe Schmidt, CENTRO "),
            CachedGeocodingService.Normalize("rua felipe schmidt, centro"));
    }
}
