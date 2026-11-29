using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using VagaAqui.API.Auth;
using VagaAqui.Application.Auth;
using VagaAqui.Application.Interfaces;
using VagaAqui.Domain.Enums;
using VagaAqui.Infrastructure.Security;

namespace VagaAqui.API.Extensions;

public static class RateLimitPolicies
{
    /// <summary>Login e cadastro: limita tentativas de força bruta por IP.</summary>
    public const string Auth = "auth";

    /// <summary>Recuperação de senha: limita envio de e-mails por IP.</summary>
    public const string PasswordReset = "password-reset";

    /// <summary>Geocodificação: protege a cota do serviço público Nominatim.</summary>
    public const string Geocoding = "geocoding";

    /// <summary>Buscas públicas de vagas: limite generoso, apenas contra abuso.</summary>
    public const string Search = "search";
}

/// <summary>Limites configuráveis em <c>RateLimiting</c> (ex.: valores mais altos nos testes).</summary>
public sealed class RateLimitingOptions
{
    public const string SectionName = "RateLimiting";

    public int AuthPermitLimit { get; set; } = 10;
    public int AuthWindowSeconds { get; set; } = 60;
    public int PasswordResetPermitLimit { get; set; } = 5;
    public int PasswordResetWindowSeconds { get; set; } = 900;
    public int GeocodingPermitLimit { get; set; } = 30;
    public int GeocodingWindowSeconds { get; set; } = 60;
    public int SearchPermitLimit { get; set; } = 120;
    public int SearchWindowSeconds { get; set; } = 60;
}

public static class SecurityExtensions
{
    public static IServiceCollection AddApiSecurity(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddHttpContextAccessor();
        services.AddScoped<ICurrentUser, CurrentUser>();

        services
            .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer();

        // Configurado a partir de JwtOptions (validadas na inicialização) para não duplicar parâmetros.
        services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
            .Configure<IOptions<JwtOptions>>((bearer, jwtOptions) =>
            {
                var jwt = jwtOptions.Value;
                bearer.MapInboundClaims = false;
                bearer.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidIssuer = jwt.Issuer,
                    ValidateAudience = true,
                    ValidAudience = jwt.Audience,
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = jwt.CreateSigningKey(),
                    ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
                    ValidateLifetime = true,
                    RequireExpirationTime = true,
                    ClockSkew = TimeSpan.FromMinutes(1),
                    NameClaimType = AuthClaims.Name,
                    RoleClaimType = AuthClaims.Role,
                };
            });

        services.AddAuthorizationBuilder()
            // Seguro por padrão: todo endpoint exige autenticação, salvo [AllowAnonymous].
            .SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build())
            .AddPolicy(Policies.CandidateOnly, policy => policy.RequireRole(nameof(UserRole.Candidate)))
            .AddPolicy(Policies.CompanyOnly, policy => policy.RequireRole(nameof(UserRole.Company)));

        services.AddApiRateLimiting(configuration);
        return services;
    }

    private static void AddApiRateLimiting(this IServiceCollection services, IConfiguration configuration)
    {
        var limits = configuration.GetSection(RateLimitingOptions.SectionName).Get<RateLimitingOptions>() ?? new();

        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.AddPolicy(RateLimitPolicies.Auth, context => FixedWindowByIp(
                context, limits.AuthPermitLimit, TimeSpan.FromSeconds(limits.AuthWindowSeconds)));
            options.AddPolicy(RateLimitPolicies.PasswordReset, context => FixedWindowByIp(
                context, limits.PasswordResetPermitLimit, TimeSpan.FromSeconds(limits.PasswordResetWindowSeconds)));
            options.AddPolicy(RateLimitPolicies.Geocoding, context => FixedWindowByIp(
                context, limits.GeocodingPermitLimit, TimeSpan.FromSeconds(limits.GeocodingWindowSeconds)));
            options.AddPolicy(RateLimitPolicies.Search, context => FixedWindowByIp(
                context, limits.SearchPermitLimit, TimeSpan.FromSeconds(limits.SearchWindowSeconds)));

            options.OnRejected = async (context, cancellationToken) =>
            {
                if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
                {
                    context.HttpContext.Response.Headers.RetryAfter = ((int)retryAfter.TotalSeconds).ToString();
                }

                var problemDetails = context.HttpContext.RequestServices.GetRequiredService<IProblemDetailsService>();
                await problemDetails.WriteAsync(new ProblemDetailsContext
                {
                    HttpContext = context.HttpContext,
                    ProblemDetails = new ProblemDetails
                    {
                        Status = StatusCodes.Status429TooManyRequests,
                        Title = "Muitas tentativas",
                        Detail = "Você fez muitas tentativas em pouco tempo. Aguarde alguns instantes e tente novamente.",
                    },
                });
            };
        });
    }

    private static RateLimitPartition<string> FixedWindowByIp(HttpContext context, int permitLimit, TimeSpan window) =>
        RateLimitPartition.GetFixedWindowLimiter(
            context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions { PermitLimit = permitLimit, Window = window, QueueLimit = 0 });
}
