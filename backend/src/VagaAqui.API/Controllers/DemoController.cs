using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using VagaAqui.Infrastructure.Data.Seed;
using VagaAqui.Infrastructure.Demo;

namespace VagaAqui.API.Controllers;

[ApiController]
[Route("api/demo")]
[AllowAnonymous]
[Produces("application/json")]
public sealed class DemoController(IOptions<DemoOptions> options) : ControllerBase
{
    /// <summary>
    /// Informa se a API roda como demonstração pública e, nesse caso, as contas de exemplo (fictícias,
    /// restauradas diariamente) para a tela de login oferecer o acesso em um clique.
    /// </summary>
    [HttpGet]
    [ProducesResponseType<DemoInfo>(StatusCodes.Status200OK)]
    public ActionResult<DemoInfo> Get()
    {
        var demo = options.Value;
        if (!demo.Enabled)
        {
            return Ok(new DemoInfo(false, null, []));
        }

        var password = DevelopmentDataSeeder.Password;
        return Ok(new DemoInfo(true, demo.ResetHour,
        [
            new DemoAccount("Candidate", "Candidata de exemplo", $"candidata.ana{DevelopmentDataSeeder.EmailDomain}", password),
            new DemoAccount("Company", "Empresa de exemplo", $"padaria{DevelopmentDataSeeder.EmailDomain}", password),
        ]));
    }
}

/// <param name="Enabled">Se a API roda como demonstração pública.</param>
/// <param name="ResetHour">Hora de Brasília da restauração diária dos dados (<c>null</c>: sem restauração).</param>
/// <param name="Accounts">Contas de exemplo para o acesso em um clique (vazia fora da demonstração).</param>
public sealed record DemoInfo(bool Enabled, int? ResetHour, IReadOnlyList<DemoAccount> Accounts);

public sealed record DemoAccount(string Role, string Label, string Email, string Password);
