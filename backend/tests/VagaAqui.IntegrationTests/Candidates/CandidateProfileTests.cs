using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VagaAqui.Application.Candidates;
using VagaAqui.Domain.Enums;
using VagaAqui.IntegrationTests.Infrastructure;

namespace VagaAqui.IntegrationTests.Candidates;

public sealed class CandidateProfileTests(VagaAquiApiFactory factory) : IntegrationTestBase(factory)
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private async Task<HttpClient> NewCandidateAsync() =>
        CreateClient().WithBearer((await CreateClient().RegisterCandidateAsync()).AccessToken);

    private static object Profile(object[]? experiences = null, string[]? skills = null) => new
    {
        fullName = "Ana Beatriz Teste",
        phone = "(48) 99999-0001",
        city = "Florianópolis",
        state = "sc",
        professionalSummary = "Atendente com experiência em varejo.",
        experiences = experiences ??
        [
            new { companyName = "Loja A", position = "Atendente", startDate = "2021-03-01", endDate = "2023-12-20", description = "Caixa." },
            new { companyName = "Loja B", position = "Supervisora", startDate = "2024-01-10", endDate = (string?)null, description = (string?)null },
        ],
        educations = new[]
        {
            new { institution = "Escola Exemplo", course = "Ensino médio", level = "HighSchool", startDate = "2015-02-01", endDate = "2017-12-15" },
        },
        skills = skills ?? ["Atendimento ao cliente", "Excel", "excel ", "  Vendas"],
    };

    [Fact]
    public async Task Updates_full_profile_and_deduplicates_skills()
    {
        var client = await NewCandidateAsync();

        var response = await client.PutAsJsonAsync("/api/candidates/me", Profile(), ApiTestClient.Json, Ct);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var profile = await response.ReadAsAsync<CandidateProfileResponse>();
        Assert.Equal("SC", profile.State);
        Assert.Equal("48999990001", profile.Phone);
        Assert.Equal(2, profile.Experiences.Count);
        Assert.Null(profile.Experiences[0].EndDate); // emprego atual primeiro
        Assert.Equal(EducationLevel.HighSchool, profile.Educations.Single().Level);
        Assert.Equal(["Atendimento ao cliente", "Excel", "Vendas"], profile.Skills);
    }

    [Fact]
    public async Task Replaces_lists_on_update_and_reuses_existing_skills()
    {
        var first = await NewCandidateAsync();
        var second = await NewCandidateAsync();
        var skill = $"Habilidade {Guid.NewGuid():N}";

        await first.PutAsJsonAsync("/api/candidates/me", Profile(skills: [skill]), ApiTestClient.Json, Ct);
        await second.PutAsJsonAsync("/api/candidates/me", Profile(skills: [skill.ToUpperInvariant()]), ApiTestClient.Json, Ct);
        var updated = await (await first.PutAsJsonAsync("/api/candidates/me", Profile(experiences: [], skills: []), ApiTestClient.Json, Ct))
            .ReadAsAsync<CandidateProfileResponse>();

        Assert.Empty(updated.Experiences);
        Assert.Empty(updated.Skills);
        var normalized = skill.ToLowerInvariant();
        Assert.Equal(1, await WithDbAsync(db => db.Skills.CountAsync(s => s.NormalizedName == normalized, Ct)));
    }

    [Fact]
    public async Task Rejects_inconsistent_dates()
    {
        var client = await NewCandidateAsync();

        var response = await client.PutAsJsonAsync("/api/candidates/me", Profile(experiences:
        [
            new { companyName = "Loja", position = "Caixa", startDate = "2023-05-01", endDate = "2022-01-01" },
        ]), ApiTestClient.Json, Ct);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("Experiences[0].EndDate", (await response.ReadAsAsync<ValidationProblemDetails>()).Errors.Keys);
    }

    [Fact]
    public async Task Resume_upload_accepts_only_real_pdf_and_replaces_previous()
    {
        var client = await NewCandidateAsync();

        var fake = await client.PostAsync("/api/candidates/me/resume", TestFiles.Form(TestFiles.FakePdf, "curriculo.pdf", "application/pdf"), Ct);
        Assert.Equal(HttpStatusCode.BadRequest, fake.StatusCode);

        var first = await (await client.PostAsync("/api/candidates/me/resume", TestFiles.Form(TestFiles.Pdf, "../../antigo.pdf", "application/pdf"), Ct))
            .ReadAsAsync<ResumeInfo>();
        var second = await client.PostAsync("/api/candidates/me/resume", TestFiles.Form(TestFiles.Pdf, "Meu Currículo.pdf", "application/pdf"), Ct);

        Assert.Equal("antigo.pdf", first.FileName); // caminho removido do nome
        Assert.Equal(HttpStatusCode.Created, second.StatusCode);
        var profile = await client.GetFromJsonAsync<CandidateProfileResponse>("/api/candidates/me", ApiTestClient.Json, Ct);
        Assert.Equal("Meu Currículo.pdf", profile!.Resume!.FileName);
        Assert.False(await WithDbAsync(db => db.Resumes.AnyAsync(r => r.Id == first.Id, Ct))); // antigo sem candidaturas é removido

        var download = await client.GetAsync("/api/candidates/me/resume", Ct);
        Assert.Equal(HttpStatusCode.OK, download.StatusCode);
        Assert.Equal("application/pdf", download.Content.Headers.ContentType?.MediaType);
        Assert.Equal(TestFiles.Pdf, await download.Content.ReadAsByteArrayAsync(Ct));
    }

    [Fact]
    public async Task Resume_is_private()
    {
        var candidate = await NewCandidateAsync();
        await candidate.PostAsync("/api/candidates/me/resume", TestFiles.Form(TestFiles.Pdf, "cv.pdf", "application/pdf"), Ct);
        var company = await Factory.NewCompanyAsync();

        Assert.Equal(HttpStatusCode.Unauthorized, (await CreateClient().GetAsync("/api/candidates/me/resume", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await company.Client.GetAsync("/api/candidates/me/resume", Ct)).StatusCode);
    }

    [Fact]
    public async Task Removing_resume_clears_profile()
    {
        var client = await NewCandidateAsync();
        await client.PostAsync("/api/candidates/me/resume", TestFiles.Form(TestFiles.Pdf, "cv.pdf", "application/pdf"), Ct);

        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync("/api/candidates/me/resume", Ct)).StatusCode);
        var profile = await client.GetFromJsonAsync<CandidateProfileResponse>("/api/candidates/me", ApiTestClient.Json, Ct);
        Assert.Null(profile!.Resume);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync("/api/candidates/me/resume", Ct)).StatusCode);
    }
}
