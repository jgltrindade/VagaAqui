namespace VagaAqui.Application.Interfaces;

public sealed record EmailMessage(string To, string Subject, string TextBody, string HtmlBody);

/// <summary>Envio de e-mails transacionais (SMTP em produção; log em desenvolvimento).</summary>
public interface IEmailSender
{
    Task SendAsync(EmailMessage message, CancellationToken cancellationToken = default);
}
