using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using VagaAqui.Application.Auth;
using VagaAqui.Application.Candidates;
using VagaAqui.Application.Companies;

namespace VagaAqui.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddOptions<AppUrlsOptions>()
            .Bind(configuration.GetSection(AppUrlsOptions.SectionName))
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<ICandidateService, CandidateService>();
        services.AddScoped<ICompanyService, CompanyService>();

        return services;
    }
}
