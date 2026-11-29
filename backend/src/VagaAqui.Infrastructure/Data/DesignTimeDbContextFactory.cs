using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace VagaAqui.Infrastructure.Data;

/// <summary>
/// Usada apenas pelas ferramentas do EF Core (<c>dotnet ef migrations add</c>), que não precisam
/// de conexão com o banco. Para aplicar migrations use a própria API (<c>dotnet run -- --migrate</c>)
/// ou <c>dotnet ef database update --connection "..."</c>.
/// </summary>
internal sealed class DesignTimeDbContextFactory : IDesignTimeDbContextFactory<AppDbContext>
{
    private const string PlaceholderConnection = "server=localhost;port=3306;database=vagaaqui;user=design-time;password=design-time";

    public AppDbContext CreateDbContext(string[] args)
    {
        var connectionString = Environment.GetEnvironmentVariable("ConnectionStrings__Default") ?? PlaceholderConnection;
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseMySQL(connectionString)
            .Options;

        return new AppDbContext(options);
    }
}
