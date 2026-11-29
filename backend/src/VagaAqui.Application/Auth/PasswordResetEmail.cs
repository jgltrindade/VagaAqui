using System.Net;
using VagaAqui.Application.Interfaces;

namespace VagaAqui.Application.Auth;

internal static class PasswordResetEmail
{
    public static EmailMessage Create(string to, string resetLink, int lifetimeMinutes)
    {
        const string subject = "Redefinição de senha — VagaAqui";

        var text =
            $"""
            Olá!

            Recebemos uma solicitação para redefinir a senha da sua conta no VagaAqui.
            Para criar uma nova senha, acesse o link abaixo (válido por {lifetimeMinutes} minutos):

            {resetLink}

            Se você não fez essa solicitação, ignore este e-mail. Sua senha atual continua válida.

            Equipe VagaAqui
            """;

        var safeLink = WebUtility.HtmlEncode(resetLink);
        var html =
            $"""
            <div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:auto;color:#1f2937">
              <h2 style="color:#0f766e">Redefinição de senha</h2>
              <p>Recebemos uma solicitação para redefinir a senha da sua conta no <strong>VagaAqui</strong>.</p>
              <p>
                <a href="{safeLink}" style="display:inline-block;padding:12px 20px;background:#0f766e;color:#fff;
                   text-decoration:none;border-radius:8px;font-weight:bold">Criar nova senha</a>
              </p>
              <p style="font-size:14px;color:#4b5563">O link é válido por {lifetimeMinutes} minutos e pode ser usado uma única vez.</p>
              <p style="font-size:14px;color:#4b5563">Se você não fez essa solicitação, ignore este e-mail.</p>
            </div>
            """;

        return new EmailMessage(to, subject, text, html);
    }
}
