using System.Collections.Concurrent;
using System.Text.RegularExpressions;
using VagaAqui.Application.Interfaces;

namespace VagaAqui.IntegrationTests.Infrastructure;

/// <summary>Captura os e-mails em memória para inspeção nos testes.</summary>
public sealed partial class FakeEmailSender : IEmailSender
{
    private readonly ConcurrentQueue<EmailMessage> _messages = new();

    public IReadOnlyCollection<EmailMessage> Messages => _messages;

    public Task SendAsync(EmailMessage message, CancellationToken cancellationToken = default)
    {
        _messages.Enqueue(message);
        return Task.CompletedTask;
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
