using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using VagaAqui.API.Auth;
using VagaAqui.API.Extensions;
using VagaAqui.Application.Geocoding;

namespace VagaAqui.API.Controllers;

/// <summary>
/// Geocodificação centralizada no backend: o frontend nunca chama o Nominatim diretamente.
/// Respostas em cache e limite de requisições por IP para respeitar a política de uso do serviço.
/// </summary>
[ApiController]
[Route("api/geocoding")]
[Produces("application/json")]
public sealed class GeocodingController(IGeocodingService geocoding) : ControllerBase
{
    /// <summary>Busca locais por endereço, bairro ou cidade (somente Brasil).</summary>
    /// <response code="503">Serviço de geocodificação indisponível.</response>
    [HttpGet("search")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.Geocoding)]
    [ProducesResponseType<IReadOnlyList<GeocodingResult>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable)]
    public Task<IReadOnlyList<GeocodingResult>> Search(
        [FromQuery(Name = "q"), Required(ErrorMessage = "Informe o endereço."), StringLength(200, MinimumLength = 3, ErrorMessage = "Digite de 3 a 200 caracteres.")]
        string query,
        CancellationToken cancellationToken) =>
        geocoding.SearchAsync(query, cancellationToken);

    /// <summary>Localiza um endereço estruturado (usado no cadastro de estabelecimentos).</summary>
    /// <response code="404">Endereço não localizado.</response>
    [HttpPost("address")]
    [Authorize(Policy = Policies.CompanyOnly)]
    [EnableRateLimiting(RateLimitPolicies.Geocoding)]
    [ProducesResponseType<GeocodingResult>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<GeocodingResult>> Address(AddressQuery address, CancellationToken cancellationToken)
    {
        var result = await geocoding.GeocodeAddressAsync(address, cancellationToken);
        return result is not null
            ? result
            : Problem(
                statusCode: StatusCodes.Status404NotFound,
                title: "Endereço não localizado",
                detail: "Não encontramos este endereço no mapa. Confira os dados ou marque o local manualmente.");
    }
}
