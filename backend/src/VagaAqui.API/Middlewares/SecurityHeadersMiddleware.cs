namespace VagaAqui.API.Middlewares;

/// <summary>
/// Cabeçalhos de segurança das respostas da API:
/// <list type="bullet">
/// <item><c>X-Content-Type-Options: nosniff</c> — o navegador respeita o Content-Type (importante para arquivos enviados).</item>
/// <item><c>X-Frame-Options: DENY</c> e <c>frame-ancestors 'none'</c> — a API não pode ser embutida em frames.</item>
/// <item><c>Content-Security-Policy: default-src 'none'</c> — mesmo que um arquivo seja aberto no navegador, nada nele é executado.</item>
/// </list>
/// O Swagger UI (somente em desenvolvimento) fica fora da CSP restritiva, pois precisa de scripts e estilos.
/// </summary>
public sealed class SecurityHeadersMiddleware(RequestDelegate next)
{
    public Task InvokeAsync(HttpContext context)
    {
        var headers = context.Response.Headers;
        headers.XContentTypeOptions = "nosniff";
        headers.XFrameOptions = "DENY";
        headers["Referrer-Policy"] = "no-referrer";
        headers["Cross-Origin-Resource-Policy"] = "cross-origin"; // logotipos são exibidos pelo frontend em outra origem

        if (!context.Request.Path.StartsWithSegments("/swagger"))
        {
            headers.ContentSecurityPolicy = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
        }

        return next(context);
    }
}
