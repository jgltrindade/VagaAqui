using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using VagaAqui.API.Auth;
using VagaAqui.Application.Applications;
using VagaAqui.Application.Candidates;
using VagaAqui.Application.Files;

namespace VagaAqui.API.Controllers;

[ApiController]
[Route("api/candidates")]
[Authorize(Policy = Policies.CandidateOnly)]
[Produces("application/json")]
public sealed class CandidatesController(
    ICandidateService candidateService,
    IApplicationService applicationService,
    IFavoriteService favoriteService) : ControllerBase
{
    /// <summary>Candidaturas do candidato, das mais recentes para as mais antigas, com o status de cada processo.</summary>
    [HttpGet("me/applications")]
    [ProducesResponseType<IReadOnlyList<MyApplicationResponse>>(StatusCodes.Status200OK)]
    public Task<IReadOnlyList<MyApplicationResponse>> GetMyApplications(CancellationToken cancellationToken) =>
        applicationService.ListMineAsync(cancellationToken);

    /// <summary>Vagas salvas pelo candidato (indica se ainda aceitam candidaturas).</summary>
    [HttpGet("me/favorites")]
    [ProducesResponseType<IReadOnlyList<FavoriteJobResponse>>(StatusCodes.Status200OK)]
    public Task<IReadOnlyList<FavoriteJobResponse>> GetMyFavorites(CancellationToken cancellationToken) =>
        favoriteService.ListMineAsync(cancellationToken);

    /// <summary>Perfil completo do candidato autenticado.</summary>
    [HttpGet("me")]
    [ProducesResponseType<CandidateProfileResponse>(StatusCodes.Status200OK)]
    public Task<CandidateProfileResponse> GetMe(CancellationToken cancellationToken) =>
        candidateService.GetMyProfileAsync(cancellationToken);

    /// <summary>Atualiza o perfil (as listas de experiências, formações e habilidades substituem as anteriores).</summary>
    [HttpPut("me")]
    [ProducesResponseType<CandidateProfileResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public Task<CandidateProfileResponse> UpdateMe(UpdateCandidateProfileRequest request, CancellationToken cancellationToken) =>
        candidateService.UpdateMyProfileAsync(request, cancellationToken);

    /// <summary>Envia o currículo em PDF (até 5 MB). Substitui o currículo atual.</summary>
    [HttpPost("me/resume")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(6 * 1024 * 1024)]
    [ProducesResponseType<ResumeInfo>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<ResumeInfo>> UploadResume(IFormFile file, CancellationToken cancellationToken)
    {
        await using var content = file.OpenReadStream();
        var resume = await candidateService.UploadResumeAsync(new UploadedFile(file.FileName, file.Length, content), cancellationToken);
        return StatusCode(StatusCodes.Status201Created, resume);
    }

    /// <summary>Baixa o currículo atual do próprio candidato.</summary>
    [HttpGet("me/resume")]
    [Produces("application/pdf")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DownloadResume(CancellationToken cancellationToken)
    {
        var file = await candidateService.DownloadMyResumeAsync(cancellationToken);
        return File(file.Content, file.ContentType, file.DownloadName);
    }

    /// <summary>Remove o currículo atual.</summary>
    [HttpDelete("me/resume")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> RemoveResume(CancellationToken cancellationToken)
    {
        await candidateService.RemoveMyResumeAsync(cancellationToken);
        return NoContent();
    }
}
