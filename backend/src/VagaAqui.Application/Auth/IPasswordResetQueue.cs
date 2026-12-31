namespace VagaAqui.Application.Auth;

/// <summary>
/// Pedidos de redefinição de senha processados em segundo plano. A API responde antes de consultar a conta:
/// assim o tempo de resposta é o mesmo, exista ou não o e-mail (evita enumeração de contas).
/// </summary>
public interface IPasswordResetQueue
{
    /// <returns><c>false</c> se a fila estiver cheia e o pedido tiver sido descartado.</returns>
    bool TryEnqueue(ForgotPasswordRequest request);
}
