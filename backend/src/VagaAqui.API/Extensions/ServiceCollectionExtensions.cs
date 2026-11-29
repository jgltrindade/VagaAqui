using System.Reflection;
using System.Text.Json.Serialization;
using Microsoft.OpenApi;
using VagaAqui.API.Middlewares;
using VagaAqui.API.Swagger;

namespace VagaAqui.API.Extensions;

public static class ServiceCollectionExtensions
{
    public const string FrontendCorsPolicy = "Frontend";

    public static IServiceCollection AddApiServices(
        this IServiceCollection services, IConfiguration configuration, IHostEnvironment environment)
    {
        services
            .AddControllers()
            .AddJsonOptions(options =>
            {
                options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
                options.JsonSerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.Never;
            });

        services.AddProblemDetails(options =>
        {
            options.CustomizeProblemDetails = context =>
                context.ProblemDetails.Extensions["traceId"] = context.HttpContext.TraceIdentifier;
        });
        services.AddExceptionHandler<GlobalExceptionHandler>();

        services.AddCors(options =>
        {
            var origins = new HashSet<string>(
                configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [],
                StringComparer.OrdinalIgnoreCase);
            var allowAnyLocalhost = environment.IsDevelopment();

            options.AddPolicy(FrontendCorsPolicy, policy => policy
                // Produção: somente as origens configuradas. Desenvolvimento: também qualquer porta de localhost,
                // pois o "ng serve" pode subir em outra porta quando a 4200 está ocupada.
                .SetIsOriginAllowed(origin => origins.Contains(origin) || (allowAnyLocalhost && IsLocalhost(origin)))
                .AllowAnyHeader()
                .AllowAnyMethod()
                .WithExposedHeaders("Content-Disposition"));
        });

        services.AddEndpointsApiExplorer();
        services.AddSwaggerGen(options =>
        {
            options.SwaggerDoc("v1", new()
            {
                Title = "VagaAqui API",
                Version = "v1",
                Description = "API da plataforma VagaAqui: vagas de emprego presenciais com busca geográfica.",
            });

            var xmlFile = $"{Assembly.GetExecutingAssembly().GetName().Name}.xml";
            options.IncludeXmlComments(Path.Combine(AppContext.BaseDirectory, xmlFile));

            options.AddSecurityDefinition(AuthorizationOperationFilter.SchemeName, new OpenApiSecurityScheme
            {
                Type = SecuritySchemeType.Http,
                Scheme = "bearer",
                BearerFormat = "JWT",
                Description = "Token de acesso obtido em /api/auth/login ou /api/auth/register.",
            });
            options.OperationFilter<AuthorizationOperationFilter>();
        });

        return services;
    }

    private static bool IsLocalhost(string origin) =>
        Uri.TryCreate(origin, UriKind.Absolute, out var uri) && uri.IsLoopback;
}
