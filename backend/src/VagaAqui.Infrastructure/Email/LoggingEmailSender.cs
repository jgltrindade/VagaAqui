using Microsoft.Extensions.Logging;
using VagaAqui.Application.Interfaces;

namespace VagaAqui.Infrastructure.Email;

/// <summary>
/// Usado quando não há SMTP configurado (desenvolvimento e demonstração): registra o e-mail no log
/// da API (incluindo links) para permitir testar os fluxos localmente.
/// </summary>
internal sealed class LoggingEmailSender(ILogger<LoggingEmailSender> logger) : IEmailSender
{
    public Task SendAsync(EmailMessage message, CancellationToken cancellationToken = default)
    {
        logger.LogWarning(
            "SMTP não configurado — e-mail NÃO enviado (desenvolvimento ou demonstração).\nPara: {To}\nAssunto: {Subject}\n\n{Body}",
            message.To, message.Subject, message.TextBody);
        return Task.CompletedTask;
    }
}
