using System.Threading.Channels;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using VagaAqui.Application.Auth;

namespace VagaAqui.Infrastructure.Security;

/// <summary>
/// Fila em memória, com tamanho limitado para não crescer sem controle sob abuso. Um pedido pendente se
/// perde se a API for encerrada: o usuário só precisa pedir o link de novo.
/// </summary>
internal sealed class PasswordResetQueue(ILogger<PasswordResetQueue> logger) : IPasswordResetQueue
{
    public const int Capacity = 500;

    private readonly Channel<ForgotPasswordRequest> _channel =
        Channel.CreateBounded<ForgotPasswordRequest>(new BoundedChannelOptions(Capacity) { SingleReader = true });

    public ChannelReader<ForgotPasswordRequest> Reader => _channel.Reader;

    public bool TryEnqueue(ForgotPasswordRequest request)
    {
        if (_channel.Writer.TryWrite(request))
        {
            return true;
        }

        logger.LogWarning("Fila de redefinição de senha cheia ({Capacity}): pedido descartado.", Capacity);
        return false;
    }
}

/// <summary>Consome a fila: cria o token e envia o e-mail, um pedido por vez, cada um em seu próprio escopo.</summary>
internal sealed class PasswordResetWorker(
    PasswordResetQueue queue,
    IServiceScopeFactory scopes,
    ILogger<PasswordResetWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var request in queue.Reader.ReadAllAsync(stoppingToken))
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                await scope.ServiceProvider.GetRequiredService<IAuthService>().RequestPasswordResetAsync(request, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                return;
            }
            catch (Exception ex)
            {
                // Uma falha (banco fora do ar, por exemplo) não pode parar a fila nem derrubar a API.
                logger.LogError(ex, "Falha ao processar um pedido de redefinição de senha.");
            }
        }
    }
}
