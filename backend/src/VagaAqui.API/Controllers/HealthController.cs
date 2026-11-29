using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VagaAqui.Infrastructure.Data;

namespace VagaAqui.API.Controllers;

[ApiController]
[Route("api/health")]
[Microsoft.AspNetCore.Authorization.AllowAnonymous]
[Produces("application/json")]
public sealed class HealthController(AppDbContext dbContext) : ControllerBase
{
    /// <summary>Verifica se a API está em execução e se o banco de dados está acessível.</summary>
    /// <response code="200">API e banco disponíveis.</response>
    /// <response code="503">Banco de dados indisponível.</response>
    [HttpGet]
    [ProducesResponseType<HealthResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<HealthResponse>(StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<HealthResponse>> Get(CancellationToken cancellationToken)
    {
        var databaseUp = await dbContext.Database.CanConnectAsync(cancellationToken);
        var response = new HealthResponse(databaseUp ? "healthy" : "degraded", databaseUp ? "up" : "down");
        return databaseUp ? Ok(response) : StatusCode(StatusCodes.Status503ServiceUnavailable, response);
    }
}

public sealed record HealthResponse(string Status, string Database);
