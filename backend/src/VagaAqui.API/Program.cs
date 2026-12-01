using VagaAqui.API.Extensions;
using VagaAqui.API.Middlewares;
using VagaAqui.Application;
using VagaAqui.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

// Limite global do corpo das requisições (o padrão do Kestrel é 30 MB). Uploads têm limites próprios, menores.
builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = 10 * 1024 * 1024);

builder.Services.AddApiServices(builder.Configuration, builder.Environment);
builder.Services.AddApiSecurity(builder.Configuration);
builder.Services.AddReverseProxySupport(builder.Configuration);
builder.Services.AddApplication(builder.Configuration);
builder.Services.AddInfrastructure(builder.Configuration, builder.Environment);

var app = builder.Build();

if (await app.TryRunAsync(args))
{
    return;
}

await app.PrepareDemoAsync();

app.UseReverseProxySupport();
app.UseExceptionHandler();
app.UseStatusCodePages();
app.UseMiddleware<SecurityHeadersMiddleware>();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/swagger/v1/swagger.json", "VagaAqui API v1");
        options.DocumentTitle = "VagaAqui API";
    });
}
else
{
    app.UseHsts();
    app.UseHttpsRedirection();
}

app.UseCors(ServiceCollectionExtensions.FrontendCorsPolicy);
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

await app.RunAsync();

/// <summary>Exposto para os testes de integração (WebApplicationFactory).</summary>
public partial class Program;
