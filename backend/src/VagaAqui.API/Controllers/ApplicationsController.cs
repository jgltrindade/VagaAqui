using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using VagaAqui.API.Auth;
using VagaAqui.Application.Applications;
using VagaAqui.Domain.Enums;

namespace VagaAqui.API.Controllers;

[ApiController]
[Produces("application/json")]
public sealed class ApplicationsController(IApplicationService applications, IFavoriteService favorites) : ControllerBase
{
    /// <summary>Candidata-se à vaga, enviando o currículo atual e uma mensagem opcional.</summary>
    /// <response code="201">Candidatura enviada.</response>
    /// <response code="404">Vaga inexistente ou indisponível.</response>
    /// <response code="409">Já existe candidatura do candidato para esta vaga.</response>
    /// <response code="422">Vaga encerrada ou com prazo vencido.</response>
    [HttpPost("api/jobs/{jobId:int}/applications")]
    [Authorize(Policy = Policies.CandidateOnly)]
    [ProducesResponseType<MyApplicationResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<MyApplicationResponse>> Apply(int jobId, ApplyRequest request, CancellationToken cancellationToken)
    {
        var created = await applications.ApplyAsync(jobId, request, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    /// <summary>Candidaturas recebidas por uma vaga da empresa (opcionalmente filtradas por status).</summary>
    [HttpGet("api/jobs/{jobId:int}/applications")]
    [Authorize(Policy = Policies.CompanyOnly)]
    [ProducesResponseType<JobApplicantsResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public Task<JobApplicantsResponse> ListForJob(int jobId, [FromQuery] ApplicationStatus? status, CancellationToken cancellationToken) =>
        applications.ListForJobAsync(jobId, status, cancellationToken);

    /// <summary>Detalhe de uma candidatura com o perfil profissional do candidato (somente a empresa dona da vaga).</summary>
    [HttpGet("api/applications/{id:int}")]
    [Authorize(Policy = Policies.CompanyOnly)]
    [ProducesResponseType<ApplicationDetailsResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public Task<ApplicationDetailsResponse> Get(int id, CancellationToken cancellationToken) =>
        applications.GetForCompanyAsync(id, cancellationToken);

    /// <summary>Atualiza o status do processo seletivo (somente a empresa dona da vaga).</summary>
    /// <remarks>Enviada → Em análise → Em processo seletivo → Aprovada ou Rejeitada. O processo não volta.</remarks>
    /// <response code="422">Transição não permitida ou candidatura finalizada.</response>
    [HttpPatch("api/applications/{id:int}/status")]
    [Authorize(Policy = Policies.CompanyOnly)]
    [ProducesResponseType<ApplicationDetailsResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status422UnprocessableEntity)]
    public Task<ApplicationDetailsResponse> ChangeStatus(int id, ChangeApplicationStatusRequest request, CancellationToken cancellationToken) =>
        applications.ChangeStatusAsync(id, request, cancellationToken);

    /// <summary>O candidato cancela a própria candidatura (o registro é mantido com status Cancelada).</summary>
    /// <response code="422">O processo já foi finalizado.</response>
    [HttpDelete("api/applications/{id:int}")]
    [Authorize(Policy = Policies.CandidateOnly)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> Cancel(int id, CancellationToken cancellationToken)
    {
        await applications.CancelAsync(id, cancellationToken);
        return NoContent();
    }

    /// <summary>Currículo enviado na candidatura (empresa dona da vaga ou o próprio candidato).</summary>
    [HttpGet("api/applications/{id:int}/resume")]
    [Produces("application/pdf")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DownloadResume(int id, CancellationToken cancellationToken)
    {
        var file = await applications.DownloadResumeAsync(id, cancellationToken);
        return File(file.Content, file.ContentType, file.DownloadName);
    }

    /// <summary>Salva a vaga nos favoritos (idempotente).</summary>
    [HttpPost("api/jobs/{jobId:int}/favorite")]
    [Authorize(Policy = Policies.CandidateOnly)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> AddFavorite(int jobId, CancellationToken cancellationToken)
    {
        await favorites.AddAsync(jobId, cancellationToken);
        return NoContent();
    }

    /// <summary>Remove a vaga dos favoritos (idempotente).</summary>
    [HttpDelete("api/jobs/{jobId:int}/favorite")]
    [Authorize(Policy = Policies.CandidateOnly)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> RemoveFavorite(int jobId, CancellationToken cancellationToken)
    {
        await favorites.RemoveAsync(jobId, cancellationToken);
        return NoContent();
    }
}
