using System.Collections.Concurrent;
using System.Text.RegularExpressions;
using VagaAqui.Application.Interfaces;

namespace VagaAqui.IntegrationTests.Infrastructure;

/// <summary>Captura os e-mails em memória para inspeção nos testes.</summary>
public sealed partial class FakeEmailSender : IEmailSender
{
    private readonly ConcurrentQueue<EmailMessage> _messages = new();

    public IReadOnlyCollection<EmailMessage> Messages => _messages;

    /// <summary>Se definido, o envio só termina quando esta tarefa terminar (simula um SMTP lento).</summary>
    public Task? Gate { get; set; }

    public async Task SendAsync(EmailMessage message, CancellationToken cancellationToken = default)
    {
        if (Gate is { } gate)
        {
            await gate.WaitAsync(cancellationToken);
        }

        _messages.Enqueue(message);
    }

    /// <summary>Espera o e-mail de número <paramref name="count"/> ao destinatário (o envio ocorre em segundo plano).</summary>
    public async Task WaitForAsync(string email, int count, CancellationToken cancellationToken)
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(TimeSpan.FromSeconds(10));
        while (SentTo(email).Count < count)
        {
            await Task.Delay(20, timeout.Token);
        }
    }

    public IReadOnlyList<EmailMessage> SentTo(string email) =>
        _messages.Where(m => string.Equals(m.To, email, StringComparison.OrdinalIgnoreCase)).ToList();

    /// <summary>Extrai o token do link de redefinição contido no último e-mail enviado ao destinatário.</summary>
    public string? LastResetTokenFor(string email)
    {
        var message = SentTo(email).LastOrDefault();
        if (message is null)
        {
            return null;
        }

        var match = ResetTokenRegex().Match(message.TextBody);
        return match.Success ? Uri.UnescapeDataString(match.Groups[1].Value) : null;
    }

    [GeneratedRegex(@"/redefinir-senha\?token=([^\s]+)")]
    private static partial Regex ResetTokenRegex();
}
