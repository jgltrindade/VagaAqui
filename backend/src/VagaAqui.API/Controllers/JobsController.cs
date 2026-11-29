using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using VagaAqui.API.Auth;
using VagaAqui.Application.Jobs;

namespace VagaAqui.API.Controllers;

[ApiController]
[Route("api/jobs")]
[Produces("application/json")]
public sealed class JobsController(IJobService jobService) : ControllerBase
{
    /// <summary>Detalhes de uma vaga publicada (a empresa dona também vê rascunhos, pausadas e encerradas).</summary>
    /// <response code="404">Vaga inexistente ou indisponível.</response>
    [HttpGet("{id:int}")]
    [AllowAnonymous]
    [ProducesResponseType<JobDetailsResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public Task<JobDetailsResponse> Get(int id, CancellationToken cancellationToken) =>
        jobService.GetAsync(id, cancellationToken);

    /// <summary>Cria uma vaga como rascunho.</summary>
    [HttpPost]
    [Authorize(Policy = Policies.CompanyOnly)]
    [ProducesResponseType<JobDetailsResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<JobDetailsResponse>> Create(JobRequest request, CancellationToken cancellationToken)
    {
        var job = await jobService.CreateAsync(request, cancellationToken);
        return CreatedAtAction(nameof(Get), new { id = job.Id }, job);
    }

    /// <summary>Atualiza uma vaga da empresa (vagas encerradas não podem ser editadas).</summary>
    [HttpPut("{id:int}")]
    [Authorize(Policy = Policies.CompanyOnly)]
    [ProducesResponseType<JobDetailsResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status422UnprocessableEntity)]
    public Task<JobDetailsResponse> Update(int id, JobRequest request, CancellationToken cancellationToken) =>
        jobService.UpdateAsync(id, request, cancellationToken);

    /// <summary>Publica, pausa ou encerra uma vaga.</summary>
    /// <remarks>Transições: Draft → Published; Published ⇄ Paused; Draft/Published/Paused → Closed.</remarks>
    /// <response code="422">Transição não permitida ou vaga sem condições de publicação.</response>
    [HttpPatch("{id:int}/status")]
    [Authorize(Policy = Policies.CompanyOnly)]
    [ProducesResponseType<JobDetailsResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status422UnprocessableEntity)]
    public Task<JobDetailsResponse> ChangeStatus(int id, ChangeJobStatusRequest request, CancellationToken cancellationToken) =>
        jobService.ChangeStatusAsync(id, request, cancellationToken);

    /// <summary>Exclui uma vaga sem candidaturas.</summary>
    /// <response code="409">A vaga já recebeu candidaturas: encerre em vez de excluir.</response>
    [HttpDelete("{id:int}")]
    [Authorize(Policy = Policies.CompanyOnly)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
    {
        await jobService.DeleteAsync(id, cancellationToken);
        return NoContent();
    }
}

[ApiController]
[Route("api/categories")]
[AllowAnonymous]
[Produces("application/json")]
public sealed class CategoriesController(IJobService jobService) : ControllerBase
{
    /// <summary>Categorias profissionais.</summary>
    [HttpGet]
    [ResponseCache(Duration = 3600, Location = ResponseCacheLocation.Any)]
    [ProducesResponseType<IReadOnlyList<CategoryResponse>>(StatusCodes.Status200OK)]
    public Task<IReadOnlyList<CategoryResponse>> Get(CancellationToken cancellationToken) =>
        jobService.ListCategoriesAsync(cancellationToken);
}
