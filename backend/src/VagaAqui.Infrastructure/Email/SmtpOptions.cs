namespace VagaAqui.Infrastructure.Email;

/// <summary>Servidor SMTP para e-mails transacionais. Sem <see cref="Host"/>, o envio real fica desativado.</summary>
public sealed class SmtpOptions
{
    public const string SectionName = "Email:Smtp";

    public string? Host { get; set; }
    public int Port { get; set; } = 587;
    public bool EnableSsl { get; set; } = true;
    public string? UserName { get; set; }
    public string? Password { get; set; }
    public string FromAddress { get; set; } = "nao-responda@vagaaqui.local";
    public string FromName { get; set; } = "VagaAqui";

    public bool IsConfigured => !string.IsNullOrWhiteSpace(Host);
}
