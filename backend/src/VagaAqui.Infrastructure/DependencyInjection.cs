using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using VagaAqui.Application.Auth;
using VagaAqui.Application.Files;
using VagaAqui.Application.Geocoding;
using VagaAqui.Application.Interfaces;
using VagaAqui.Infrastructure.Data;
using VagaAqui.Infrastructure.Data.Seed;
using VagaAqui.Infrastructure.Demo;
using VagaAqui.Infrastructure.Email;
using VagaAqui.Infrastructure.Geocoding;
using VagaAqui.Infrastructure.Security;
using VagaAqui.Infrastructure.Storage;

namespace VagaAqui.Infrastructure;

public static class DependencyInjection
{
    public const string ConnectionStringName = "Default";

    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services, IConfiguration configuration, IHostEnvironment environment)
    {
        var connectionString = configuration.GetConnectionString(ConnectionStringName);
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            throw new InvalidOperationException(
                $"A connection string '{ConnectionStringName}' não foi configurada. " +
                "Em desenvolvimento use: dotnet user-secrets set \"ConnectionStrings:Default\" \"<connection string>\" " +
                "(veja o README).");
        }

        services.AddSingleton(TimeProvider.System);
        services.AddScoped<AuditableEntityInterceptor>();

        services.AddDbContext<AppDbContext>((serviceProvider, options) =>
        {
            options.UseMySQL(connectionString);
            options.AddInterceptors(serviceProvider.GetRequiredService<AuditableEntityInterceptor>());
        });
        services.AddScoped<IAppDbContext>(sp => sp.GetRequiredService<AppDbContext>());

        // Segurança
        services.AddOptions<JwtOptions>()
            .Bind(configuration.GetSection(JwtOptions.SectionName))
            .ValidateDataAnnotations()
            .ValidateOnStart();
        services.AddSingleton<IPasswordHasher, IdentityPasswordHasher>();
        services.AddSingleton<ITokenService, JwtTokenService>();

        // Redefinição de senha em segundo plano: a resposta não espera o banco nem o SMTP.
        services.AddSingleton<PasswordResetQueue>();
        services.AddSingleton<IPasswordResetQueue>(sp => sp.GetRequiredService<PasswordResetQueue>());
        services.AddHostedService<PasswordResetWorker>();

        // Arquivos (currículos e logotipos)
        services.Configure<StorageOptions>(configuration.GetSection(StorageOptions.SectionName));
        services.AddSingleton<IFileStorage, LocalFileStorage>();

        // Geocodificação (Nominatim): User-Agent identificado e fila global de 1 req/s.
        services.Configure<NominatimOptions>(configuration.GetSection(NominatimOptions.SectionName));
        services.AddSingleton<NominatimThrottle>();
        services.AddHttpClient<IGeocodingProvider, NominatimGeocodingProvider>((sp, client) =>
        {
            var nominatim = sp.GetRequiredService<IOptions<NominatimOptions>>().Value;
            client.BaseAddress = new Uri(nominatim.BaseUrl);
            client.Timeout = TimeSpan.FromSeconds(nominatim.TimeoutSeconds);
            var contact = string.IsNullOrWhiteSpace(nominatim.Contact) ? "projeto de portfolio" : nominatim.Contact.Trim();
            client.DefaultRequestHeaders.UserAgent.ParseAdd($"VagaAqui/1.0 (+{contact})");
            client.DefaultRequestHeaders.AcceptLanguage.ParseAdd("pt-BR");
        });

        services.AddScoped<DevelopmentDataSeeder>();

        // Demonstração pública: dados de exemplo na inicialização e restauração diária.
        var demoSection = configuration.GetSection(DemoOptions.SectionName);
        services.Configure<DemoOptions>(demoSection);
        var demoEnabled = demoSection.Get<DemoOptions>()?.Enabled == true;
        if (demoEnabled)
        {
            services.AddScoped<DemoDataService>();
            services.AddHostedService<DemoResetService>();
        }

        // E-mail
        var smtpSection = configuration.GetSection(SmtpOptions.SectionName);
        services.Configure<SmtpOptions>(smtpSection);
        if (smtpSection.Get<SmtpOptions>()?.IsConfigured == true)
        {
            services.AddScoped<IEmailSender, SmtpEmailSender>();
        }
        else if (environment.IsProduction() && !demoEnabled)
        {
            // Na demonstração, sem SMTP, os e-mails só vão para o log do servidor (a tela não oferece
            // "esqueci minha senha"; as contas de exemplo são restauradas todo dia).
            throw new InvalidOperationException(
                "Configure o servidor de e-mail (Email:Smtp:Host) para executar em produção.");
        }
        else
        {
            services.AddScoped<IEmailSender, LoggingEmailSender>();
        }

        return services;
    }
}
