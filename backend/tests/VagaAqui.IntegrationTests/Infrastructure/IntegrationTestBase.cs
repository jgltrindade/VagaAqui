using Microsoft.Extensions.DependencyInjection;
using VagaAqui.Infrastructure.Data;

namespace VagaAqui.IntegrationTests.Infrastructure;

[Collection(ApiCollection.Name)]
public abstract class IntegrationTestBase
{
    protected IntegrationTestBase(VagaAquiApiFactory factory)
    {
        if (VagaAquiApiFactory.ConnectionString is null)
        {
            Assert.Skip(VagaAquiApiFactory.SkipReason);
        }

        Factory = factory;
    }

    protected VagaAquiApiFactory Factory { get; }

    protected HttpClient CreateClient() => Factory.CreateClient();

    /// <summary>Executa uma ação com um <see cref="AppDbContext"/> em escopo próprio.</summary>
    protected async Task WithDbAsync(Func<AppDbContext, Task> action)
    {
        await using var scope = Factory.Services.CreateAsyncScope();
        await action(scope.ServiceProvider.GetRequiredService<AppDbContext>());
    }

    protected async Task<T> WithDbAsync<T>(Func<AppDbContext, Task<T>> action)
    {
        await using var scope = Factory.Services.CreateAsyncScope();
        return await action(scope.ServiceProvider.GetRequiredService<AppDbContext>());
    }
}
