using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using VagaAqui.API.Auth;
using VagaAqui.Application.Companies;

namespace VagaAqui.API.Controllers;

[ApiController]
[Route("api/companies")]
[Authorize(Policy = Policies.CompanyOnly)]
[Produces("application/json")]
public sealed class CompaniesController(ICompanyService companyService) : ControllerBase
{
    /// <summary>Perfil da empresa autenticada.</summary>
    /// <response code="200">Perfil encontrado.</response>
    /// <response code="401">Não autenticado.</response>
    /// <response code="403">Usuário não é empresa.</response>
    [HttpGet("me")]
    [ProducesResponseType<CompanyProfileResponse>(StatusCodes.Status200OK)]
    public Task<CompanyProfileResponse> GetMe(CancellationToken cancellationToken) =>
        companyService.GetMyProfileAsync(cancellationToken);
}
