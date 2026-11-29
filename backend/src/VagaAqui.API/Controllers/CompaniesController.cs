using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using VagaAqui.API.Auth;
using VagaAqui.API.Extensions;
using VagaAqui.Application.Common;
using VagaAqui.Application.Companies;
using VagaAqui.Application.Files;
using VagaAqui.Application.Jobs;

namespace VagaAqui.API.Controllers;

[ApiController]
[Route("api/companies")]
[Authorize(Policy = Policies.CompanyOnly)]
[Produces("application/json")]
public sealed class CompaniesController(
    ICompanyService companyService,
    IEstablishmentService establishmentService,
    IJobService jobService) : ControllerBase
{
    /// <summary>Perfil da empresa autenticada.</summary>
    [HttpGet("me")]
    [ProducesResponseType<CompanyProfileResponse>(StatusCodes.Status200OK)]
    public Task<CompanyProfileResponse> GetMe(CancellationToken cancellationToken) =>
        companyService.GetMyProfileAsync(cancellationToken);

    /// <summary>Atualiza os dados da empresa.</summary>
    /// <response code="409">CNPJ já cadastrado em outra conta.</response>
    [HttpPut("me")]
    [ProducesResponseType<CompanyProfileResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public Task<CompanyProfileResponse> UpdateMe(UpdateCompanyProfileRequest request, CancellationToken cancellationToken) =>
        companyService.UpdateMyProfileAsync(request, cancellationToken);

    /// <summary>Envia ou substitui o logotipo (PNG, JPG ou WebP, até 2 MB).</summary>
    [HttpPut("me/logo")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(3 * 1024 * 1024)]
    [ProducesResponseType<CompanyProfileResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<CompanyProfileResponse> UploadLogo(IFormFile file, CancellationToken cancellationToken)
    {
        await using var content = file.OpenReadStream();
        return await companyService.UpdateLogoAsync(new UploadedFile(file.FileName, file.Length, content), cancellationToken);
    }

    /// <summary>Remove o logotipo.</summary>
    [HttpDelete("me/logo")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> RemoveLogo(CancellationToken cancellationToken)
    {
        await companyService.RemoveLogoAsync(cancellationToken);
        return NoContent();
    }

    /// <summary>Logotipo público de uma empresa.</summary>
    [HttpGet("{companyId:int}/logo")]
    [AllowAnonymous]
    [ResponseCache(Duration = 3600, Location = ResponseCacheLocation.Any)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetLogo(int companyId, CancellationToken cancellationToken)
    {
        var logo = await companyService.GetLogoAsync(companyId, cancellationToken);
        return File(logo.Content, logo.ContentType);
    }

    /// <summary>Indicadores do painel da empresa.</summary>
    [HttpGet("me/dashboard")]
    [ProducesResponseType<CompanyDashboardResponse>(StatusCodes.Status200OK)]
    public Task<CompanyDashboardResponse> GetDashboard(CancellationToken cancellationToken) =>
        companyService.GetDashboardAsync(cancellationToken);

    /// <summary>Vagas da empresa em qualquer status (rascunho, publicada, pausada, encerrada).</summary>
    [HttpGet("me/jobs")]
    [ProducesResponseType<PagedResult<CompanyJobListItem>>(StatusCodes.Status200OK)]
    public Task<PagedResult<CompanyJobListItem>> GetMyJobs([FromQuery] CompanyJobsQuery query, CancellationToken cancellationToken) =>
        jobService.ListMineAsync(query, cancellationToken);

    /// <summary>Estabelecimentos (unidades físicas) da empresa.</summary>
    [HttpGet("establishments")]
    [ProducesResponseType<IReadOnlyList<EstablishmentResponse>>(StatusCodes.Status200OK)]
    public Task<IReadOnlyList<EstablishmentResponse>> GetEstablishments(CancellationToken cancellationToken) =>
        establishmentService.ListMineAsync(cancellationToken);

    /// <summary>Cadastra um estabelecimento. Sem coordenadas, o endereço é geocodificado pela API.</summary>
    /// <response code="422">Endereço não localizado: informe as coordenadas marcando o local no mapa.</response>
    [HttpPost("establishments")]
    [ProducesResponseType<EstablishmentResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<EstablishmentResponse>> CreateEstablishment(EstablishmentRequest request, CancellationToken cancellationToken)
    {
        var created = await establishmentService.CreateAsync(request, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    /// <summary>Atualiza um estabelecimento da empresa.</summary>
    [HttpPut("establishments/{id:int}")]
    [ProducesResponseType<EstablishmentResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public Task<EstablishmentResponse> UpdateEstablishment(int id, EstablishmentRequest request, CancellationToken cancellationToken) =>
        establishmentService.UpdateAsync(id, request, cancellationToken);

    /// <summary>Remove um estabelecimento sem vagas vinculadas.</summary>
    /// <response code="409">Há vagas vinculadas ao estabelecimento.</response>
    [HttpDelete("establishments/{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> DeleteEstablishment(int id, CancellationToken cancellationToken)
    {
        await establishmentService.DeleteAsync(id, cancellationToken);
        return NoContent();
    }
}
