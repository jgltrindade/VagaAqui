namespace VagaAqui.Application.Auth;

public interface IAuthService
{
    Task<AuthResponse> RegisterAsync(RegisterRequest request, CancellationToken cancellationToken);
    Task<AuthResponse> LoginAsync(LoginRequest request, CancellationToken cancellationToken);

    /// <summary>
    /// Envia o link de redefinição se o e-mail pertencer a uma conta ativa. Não informa se o e-mail
    /// existe, para não permitir a enumeração de contas. Executado pela fila <see cref="IPasswordResetQueue"/>,
    /// fora da requisição HTTP.
    /// </summary>
    Task RequestPasswordResetAsync(ForgotPasswordRequest request, CancellationToken cancellationToken);

    Task ResetPasswordAsync(ResetPasswordRequest request, CancellationToken cancellationToken);
}
