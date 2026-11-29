using System.Net;
using Microsoft.AspNetCore.HttpOverrides;

namespace VagaAqui.API.Extensions;

/// <summary>Publicação atrás de proxy reverso (Nginx, balanceador de carga).</summary>
public sealed class ReverseProxyOptions
{
    public const string SectionName = "ReverseProxy";

    /// <summary>Habilita a leitura de X-Forwarded-For/X-Forwarded-Proto.</summary>
    public bool Enabled { get; set; }

    /// <summary>IPs dos proxies confiáveis. Obrigatório quando habilitado: cabeçalhos de outras origens são ignorados.</summary>
    public string[] KnownProxies { get; set; } = [];
}

public static class ReverseProxyExtensions
{
    /// <summary>
    /// Sem isso, atrás de um proxy todas as requisições teriam o IP do proxy: o limite de tentativas por IP
    /// bloquearia todos os usuários juntos e o redirecionamento HTTPS não reconheceria o protocolo original.
    /// </summary>
    public static IServiceCollection AddReverseProxySupport(this IServiceCollection services, IConfiguration configuration)
    {
        var proxy = configuration.GetSection(ReverseProxyOptions.SectionName).Get<ReverseProxyOptions>() ?? new();
        if (!proxy.Enabled)
        {
            return services;
        }

        if (proxy.KnownProxies.Length == 0)
        {
            throw new InvalidOperationException(
                "ReverseProxy:Enabled requer ReverseProxy:KnownProxies com os IPs dos proxies confiáveis.");
        }

        services.Configure<ForwardedHeadersOptions>(options =>
        {
            options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
            options.ForwardLimit = 1;
            options.KnownProxies.Clear();
            foreach (var ip in proxy.KnownProxies)
            {
                options.KnownProxies.Add(IPAddress.Parse(ip));
            }
        });
        return services;
    }

    public static IApplicationBuilder UseReverseProxySupport(this WebApplication app)
    {
        var enabled = app.Configuration.GetValue<bool>($"{ReverseProxyOptions.SectionName}:Enabled");
        return enabled ? app.UseForwardedHeaders() : app;
    }
}
