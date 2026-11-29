using Microsoft.Extensions.Logging;
using VagaAqui.Application.Interfaces;

namespace VagaAqui.Infrastructure.Email;

/// <summary>
/// Usado apenas fora de produção quando não há SMTP configurado: registra o e-mail no log
/// da API (incluindo links) para permitir testar os fluxos localmente.
/// </summary>
internal sealed class LoggingEmailSender(ILogger<LoggingEmailSender> logger) : IEmailSender
{
    public Task SendAsync(EmailMessage message, CancellationToken cancellationToken = default)
    {
        logger.LogWarning(
            "SMTP não configurado — e-mail NÃO enviado (somente desenvolvimento).\nPara: {To}\nAssunto: {Subject}\n\n{Body}",
            message.To, message.Subject, message.TextBody);
        return Task.CompletedTask;
    }
}
