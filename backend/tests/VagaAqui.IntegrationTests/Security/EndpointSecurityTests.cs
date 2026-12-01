using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc.Controllers;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using VagaAqui.API.Auth;
using VagaAqui.IntegrationTests.Infrastructure;

namespace VagaAqui.IntegrationTests.Security;

/// <summary>
/// Trava de segurança: lista explícita dos endpoints públicos. Um endpoint novo sem autorização,
/// ou um endpoint de área (empresa/candidato) sem a política do perfil, faz o teste falhar.
/// </summary>
public sealed class EndpointSecurityTests(VagaAquiApiFactory factory) : IntegrationTestBase(factory)
{
    private static readonly HashSet<string> PublicEndpoints =
    [
        "GET api/health",
        "GET api/demo",
        "POST api/auth/register",
        "POST api/auth/login",
        "POST api/auth/forgot-password",
        "POST api/auth/reset-password",
        "GET api/jobs",
        "GET api/jobs/{id:int}",
        "GET api/jobs/nearby",
        "GET api/jobs/map",
        "GET api/categories",
        "GET api/geocoding/search",
        "GET api/companies/{companyId:int}/logo",
    ];

    private sealed record EndpointInfo(string Key, bool IsAnonymous, IReadOnlyList<string> Policies);

    private List<EndpointInfo> Endpoints() =>
        Factory.Services.GetRequiredService<EndpointDataSource>().Endpoints
            .OfType<RouteEndpoint>()
            .Where(e => e.Metadata.GetMetadata<ControllerActionDescriptor>() is not null)
            .Select(e => new EndpointInfo(
                $"{e.Metadata.GetMetadata<HttpMethodMetadata>()!.HttpMethods.Single()} {e.RoutePattern.RawText}",
                e.Metadata.GetMetadata<IAllowAnonymous>() is not null,
                e.Metadata.GetOrderedMetadata<IAuthorizeData>().Select(a => a.Policy).OfType<string>().ToList()))
            .ToList();

    [Fact]
    public void Only_the_allowlisted_endpoints_are_public()
    {
        var anonymous = Endpoints().Where(e => e.IsAnonymous).Select(e => e.Key).ToHashSet();

        Assert.Equal(PublicEndpoints.Order(), anonymous.Order());
    }

    [Fact]
    public void Company_and_candidate_areas_require_the_matching_profile()
    {
        var endpoints = Endpoints().Where(e => !e.IsAnonymous).ToList();

        Assert.All(endpoints.Where(e => e.Key.Contains(" api/companies/")), e => Assert.Contains(Policies.CompanyOnly, e.Policies));
        Assert.All(endpoints.Where(e => e.Key.Contains(" api/candidates/")), e => Assert.Contains(Policies.CandidateOnly, e.Policies));
        // Gestão de vagas e decisões do processo seletivo: somente empresas.
        Assert.All(endpoints.Where(e => e.Key is "POST api/jobs" or "PUT api/jobs/{id:int}" or "DELETE api/jobs/{id:int}"
                                        or "PATCH api/jobs/{id:int}/status" or "PATCH api/applications/{id:int}/status"),
            e => Assert.Contains(Policies.CompanyOnly, e.Policies));
    }

    [Fact]
    public void Every_non_public_endpoint_requires_authentication()
    {
        // A política padrão (FallbackPolicy) exige usuário autenticado; aqui garantimos que ela está configurada.
        var options = Factory.Services.GetRequiredService<Microsoft.Extensions.Options.IOptions<AuthorizationOptions>>().Value;

        Assert.NotNull(options.FallbackPolicy);
        Assert.Contains(options.FallbackPolicy!.Requirements, r => r is Microsoft.AspNetCore.Authorization.Infrastructure.DenyAnonymousAuthorizationRequirement);
    }

    [Fact]
    public async Task Api_responses_carry_security_headers()
    {
        var response = await CreateClient().GetAsync("/api/categories", TestContext.Current.CancellationToken);

        Assert.Equal("nosniff", response.Headers.GetValues("X-Content-Type-Options").Single());
        Assert.Equal("DENY", response.Headers.GetValues("X-Frame-Options").Single());
        Assert.Contains("default-src 'none'", response.Headers.GetValues("Content-Security-Policy").Single());
    }
}
