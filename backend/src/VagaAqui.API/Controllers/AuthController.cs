using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using VagaAqui.API.Extensions;
using VagaAqui.Application.Auth;

namespace VagaAqui.API.Controllers;

[ApiController]
[Route("api/auth")]
[AllowAnonymous]
[Produces("application/json")]
public sealed class AuthController(IAuthService authService, IPasswordResetQueue passwordResetQueue) : ControllerBase
{
    /// <summary>Cria uma conta de candidato ou de empresa e já retorna o token de acesso.</summary>
    /// <response code="201">Conta criada.</response>
    /// <response code="400">Dados inválidos.</response>
    /// <response code="409">E-mail já cadastrado.</response>
    [HttpPost("register")]
    [EnableRateLimiting(RateLimitPolicies.Auth)]
    [ProducesResponseType<AuthResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<AuthResponse>> Register(RegisterRequest request, CancellationToken cancellationToken)
    {
        var response = await authService.RegisterAsync(request, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, response);
    }

    /// <summary>Autentica com e-mail e senha.</summary>
    /// <response code="200">Autenticado.</response>
    /// <response code="401">E-mail ou senha inválidos.</response>
    [HttpPost("login")]
    [EnableRateLimiting(RateLimitPolicies.Auth)]
    [ProducesResponseType<AuthResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    public Task<AuthResponse> Login(LoginRequest request, CancellationToken cancellationToken) =>
        authService.LoginAsync(request, cancellationToken);

    /// <summary>Envia um link de redefinição de senha, se o e-mail pertencer a uma conta.</summary>
    /// <remarks>
    /// A resposta é sempre a mesma, exista ou não a conta, para não expor e-mails cadastrados. A consulta e o
    /// envio acontecem em segundo plano, para que o tempo de resposta também não revele nada.
    /// </remarks>
    /// <response code="202">Solicitação recebida.</response>
    [HttpPost("forgot-password")]
    [EnableRateLimiting(RateLimitPolicies.PasswordReset)]
    [ProducesResponseType<MessageResponse>(StatusCodes.Status202Accepted)]
    public IActionResult ForgotPassword(ForgotPasswordRequest request)
    {
        passwordResetQueue.TryEnqueue(request);
        return Accepted(new MessageResponse(
            "Se o e-mail estiver cadastrado, você receberá em instantes um link para redefinir a senha."));
    }

    /// <summary>Define uma nova senha usando o token recebido por e-mail (uso único).</summary>
    /// <response code="204">Senha alterada.</response>
    /// <response code="400">Token inválido, expirado ou senha fora da política.</response>
    [HttpPost("reset-password")]
    [EnableRateLimiting(RateLimitPolicies.PasswordReset)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> ResetPassword(ResetPasswordRequest request, CancellationToken cancellationToken)
    {
        await authService.ResetPasswordAsync(request, cancellationToken);
        return NoContent();
    }
}
