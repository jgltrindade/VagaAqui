using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using VagaAqui.Application.Applications;
using VagaAqui.Application.Auth;
using VagaAqui.Application.Candidates;
using VagaAqui.Application.Companies;
using VagaAqui.Application.Geocoding;
using VagaAqui.Application.Jobs;

namespace VagaAqui.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddOptions<AppUrlsOptions>()
            .Bind(configuration.GetSection(AppUrlsOptions.SectionName))
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddMemoryCache();

        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<ICandidateService, CandidateService>();
        services.AddScoped<ICompanyService, CompanyService>();
        services.AddScoped<IEstablishmentService, EstablishmentService>();
        services.AddScoped<IJobService, JobService>();
        services.AddScoped<IJobSearchService, JobSearchService>();
        services.AddScoped<IApplicationService, ApplicationService>();
        services.AddScoped<IFavoriteService, FavoriteService>();
        services.AddScoped<IGeocodingService, CachedGeocodingService>();

        return services;
    }
}
