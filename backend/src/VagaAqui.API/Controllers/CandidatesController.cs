using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using VagaAqui.API.Auth;
using VagaAqui.Application.Candidates;

namespace VagaAqui.API.Controllers;

[ApiController]
[Route("api/candidates")]
[Authorize(Policy = Policies.CandidateOnly)]
[Produces("application/json")]
public sealed class CandidatesController(ICandidateService candidateService) : ControllerBase
{
    /// <summary>Perfil do candidato autenticado.</summary>
    /// <response code="200">Perfil encontrado.</response>
    /// <response code="401">Não autenticado.</response>
    /// <response code="403">Usuário não é candidato.</response>
    [HttpGet("me")]
    [ProducesResponseType<CandidateProfileResponse>(StatusCodes.Status200OK)]
    public Task<CandidateProfileResponse> GetMe(CancellationToken cancellationToken) =>
        candidateService.GetMyProfileAsync(cancellationToken);
}
