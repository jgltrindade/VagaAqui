using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using VagaAqui.Application.Common;
using VagaAqui.Infrastructure.Demo;
using VagaAqui.IntegrationTests.Infrastructure;

namespace VagaAqui.IntegrationTests.Demo;

/// <summary>
/// A demonstração do GitHub Pages simula a API no navegador com os mesmos dados do seed, gravados em
/// <c>frontend/src/app/demo/demo-data.json</c>. Este teste falha se o seed mudar e o arquivo não. Para
/// atualizá-lo, execute os testes com a variável de ambiente <c>UPDATE_DEMO_DATA=1</c>.
/// </summary>
public sealed class DemoSnapshotTests(VagaAquiApiFactory factory) : IntegrationTestBase(factory)
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        WriteIndented = true,
        NewLine = "\n",
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
        Converters = { new JsonStringEnumConverter() },
    };

    [Fact]
    public async Task Browser_demo_data_matches_the_seed()
    {
        await using var demo = Factory.WithWebHostBuilder(b => b.UseSetting("Demo:Enabled", "true"));
        await using (var scope = demo.Services.CreateAsyncScope())
        {
            await scope.ServiceProvider.GetRequiredService<DemoDataService>().ResetAsync(Ct);
        }

        var actual = await BuildSnapshotAsync() + "\n";
        var path = SnapshotPath();
        if (Environment.GetEnvironmentVariable("UPDATE_DEMO_DATA") == "1")
        {
            await File.WriteAllTextAsync(path, actual, Ct);
        }

        var saved = (await File.ReadAllTextAsync(path, Ct)).ReplaceLineEndings("\n");
        Assert.True(saved == actual,
            "O seed mudou e a demonstração do GitHub Pages não. Execute os testes com UPDATE_DEMO_DATA=1 e versione demo-data.json.");
    }

    /// <summary>Datas relativas a hoje, para que o arquivo não envelheça.</summary>
    private Task<string> BuildSnapshotAsync() => WithDbAsync(async db =>
    {
        var now = DateTime.UtcNow;
        var today = BrazilTime.Today(TimeProvider.System);
        double DaysAgo(DateTime value) => Math.Round((now - value).TotalDays * 2) / 2;
        int MonthsAgo(DateOnly value) => ((today.Year - value.Year) * 12) + today.Month - value.Month;
        int? OptionalMonthsAgo(DateOnly? value) => value is { } v ? MonthsAgo(v) : null;

        var companies = await db.Companies.AsNoTracking().Include(c => c.User).OrderBy(c => c.Id).ToListAsync(Ct);
        var candidates = await db.Candidates.AsNoTracking().Include(c => c.User).Include(c => c.Experiences).Include(c => c.Educations)
            .OrderBy(c => c.Id).ToListAsync(Ct);
        var jobs = await db.Jobs.AsNoTracking().OrderBy(j => j.Id).ToListAsync(Ct);
        var applications = await db.Applications.AsNoTracking().OrderBy(a => a.Id).ToListAsync(Ct);
        var favorites = await db.Favorites.AsNoTracking().OrderBy(f => f.CandidateId).ThenBy(f => f.JobId).ToListAsync(Ct);

        return JsonSerializer.Serialize(new
        {
            Categories = await db.Categories.AsNoTracking().OrderBy(c => c.Id)
                .Select(c => new { c.Id, c.Name, c.Slug, c.Icon }).ToListAsync(Ct),
            Companies = companies.Select(c => new
            {
                c.Id, c.User.Email, c.LegalName, c.TradeName, c.Cnpj, c.Description, c.Website, c.Phone,
            }),
            Establishments = await db.Establishments.AsNoTracking().OrderBy(e => e.Id)
                .Select(e => new
                {
                    e.Id, e.CompanyId, e.Name, e.ZipCode, e.Street, e.Number, e.Complement, e.Neighborhood, e.City, e.State,
                    Latitude = (double)e.Latitude, Longitude = (double)e.Longitude,
                }).ToListAsync(Ct),
            Jobs = jobs.Select(j => new
            {
                j.Id, j.CompanyId, j.EstablishmentId, j.CategoryId, j.Title, j.Description, j.Responsibilities, j.Requirements,
                j.DesirableRequirements, SalaryMin = (double?)j.SalaryMin, SalaryMax = (double?)j.SalaryMax, j.ContractType,
                j.WorkSchedule, j.Benefits, j.ExperienceLevel, j.Status,
                PublishedDaysAgo = j.PublishedAt is { } published ? DaysAgo(published) : (double?)null,
                DeadlineInDays = j.ApplicationDeadline.DayNumber - today.DayNumber,
            }),
            Candidates = candidates.Select(c => new
            {
                c.Id, c.User.Email, c.FullName, c.Phone, c.City, c.State, c.ProfessionalSummary,
                Experiences = c.Experiences.OrderBy(e => e.Id).Select(e => new
                {
                    e.CompanyName, e.Position, StartMonthsAgo = MonthsAgo(e.StartDate), EndMonthsAgo = OptionalMonthsAgo(e.EndDate), e.Description,
                }),
                Educations = c.Educations.OrderBy(e => e.Id).Select(e => new
                {
                    e.Institution, e.Course, e.Level, StartMonthsAgo = MonthsAgo(e.StartDate), EndMonthsAgo = OptionalMonthsAgo(e.EndDate),
                }),
            }),
            Applications = applications.Select(a => new
            {
                a.Id, a.CandidateId, a.JobId, a.Status, a.Message,
                AppliedDaysAgo = DaysAgo(a.AppliedAt), StatusUpdatedDaysAgo = DaysAgo(a.StatusUpdatedAt),
            }),
            Favorites = favorites.Select(f => new { f.CandidateId, f.JobId, CreatedDaysAgo = DaysAgo(f.CreatedAt) }),
        }, Json);
    });

    private static string SnapshotPath()
    {
        for (var directory = new DirectoryInfo(AppContext.BaseDirectory); directory is not null; directory = directory.Parent)
        {
            var folder = Path.Combine(directory.FullName, "frontend", "src", "app");
            if (Directory.Exists(folder))
            {
                return Path.Combine(Directory.CreateDirectory(Path.Combine(folder, "demo")).FullName, "demo-data.json");
            }
        }

        throw new DirectoryNotFoundException("Pasta frontend/src/app não encontrada a partir do diretório dos testes.");
    }
}
