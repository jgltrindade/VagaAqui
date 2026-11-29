using System.ComponentModel.DataAnnotations;

namespace VagaAqui.Application.Auth;

/// <summary>URLs públicas usadas em links enviados por e-mail.</summary>
public sealed class AppUrlsOptions
{
    public const string SectionName = "App";

    /// <summary>Endereço do frontend, sem barra final (ex.: https://vagaaqui.com.br).</summary>
    [Required(ErrorMessage = "Configure App:FrontendBaseUrl.")]
    [Url]
    public string FrontendBaseUrl { get; set; } = string.Empty;

    [Range(5, 1440)]
    public int PasswordResetTokenLifetimeMinutes { get; set; } = 30;
}
