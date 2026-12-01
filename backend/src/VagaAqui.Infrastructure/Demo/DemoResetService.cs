using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using VagaAqui.Application.Common;

namespace VagaAqui.Infrastructure.Demo;

/// <summary>Restaura os dados da demonstração todos os dias, no horário de Brasília configurado.</summary>
internal sealed class DemoResetService(
    IServiceScopeFactory scopes,
    IOptions<DemoOptions> options,
    TimeProvider timeProvider,
    ILogger<DemoResetService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (options.Value.ResetHour is not { } hour)
        {
            return;
        }

        while (!stoppingToken.IsCancellationRequested)
        {
            var next = BrazilTime.NextAt(hour, timeProvider.GetUtcNow());
            logger.LogInformation("Demonstração: próxima restauração dos dados em {Next:O}.", next);
            try
            {
                await Task.Delay(next - timeProvider.GetUtcNow(), timeProvider, stoppingToken);
                await using var scope = scopes.CreateAsyncScope();
                await scope.ServiceProvider.GetRequiredService<DemoDataService>().ResetAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                return;
            }
            catch (Exception ex)
            {
                // Uma falha (banco fora do ar, por exemplo) não derruba a API: tenta de novo no próximo dia.
                logger.LogError(ex, "Demonstração: falha ao restaurar os dados de exemplo.");
            }
        }
    }
}
