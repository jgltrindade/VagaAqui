using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using VagaAqui.Application.Applications;
using VagaAqui.Application.Auth;
using VagaAqui.Application.Jobs;
using VagaAqui.Domain.Enums;
using VagaAqui.IntegrationTests.Infrastructure;

namespace VagaAqui.IntegrationTests.Applications;

public sealed class ApplicationTests(VagaAquiApiFactory factory) : IntegrationTestBase(factory)
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private async Task<(HttpClient Client, AuthResponse Auth)> NewCandidateAsync(bool withResume = false)
    {
        var auth = await CreateClient().RegisterCandidateAsync();
        var client = CreateClient().WithBearer(auth.AccessToken);
        if (withResume)
        {
            (await client.PostAsync("/api/candidates/me/resume", TestFiles.Form(TestFiles.Pdf, "cv.pdf", "application/pdf"), Ct)).EnsureSuccessStatusCode();
        }

        return (client, auth);
    }

    private static Task<HttpResponseMessage> ApplyAsync(HttpClient client, int jobId, string? message = null) =>
        client.PostAsJsonAsync($"/api/jobs/{jobId}/applications", new { message }, ApiTestClient.Json, Ct);

    [Fact]
    public async Task Candidate_applies_with_current_resume_and_sees_it_in_the_list()
    {
        var company = await Factory.NewCompanyAsync();
        var job = await company.CreatePublishedJobAsync();
        var (candidate, _) = await NewCandidateAsync(withResume: true);

        var response = await ApplyAsync(candidate, job.Id, "  Tenho disponibilidade imediata.  ");

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = await response.ReadAsAsync<MyApplicationResponse>();
        Assert.Equal(ApplicationStatus.Submitted, created.Status);
        Assert.True(created.HasResume);
        Assert.Equal("Tenho disponibilidade imediata.", created.Message);

        var mine = await candidate.GetFromJsonAsync<List<MyApplicationResponse>>("/api/candidates/me/applications", ApiTestClient.Json, Ct);
        Assert.Equal([job.Id], mine!.Select(a => a.JobId));
        Assert.Equal(job.Title, mine![0].JobTitle);
    }

    [Fact]
    public async Task Cannot_apply_twice_to_the_same_job()
    {
        var job = await (await Factory.NewCompanyAsync()).CreatePublishedJobAsync();
        var (candidate, _) = await NewCandidateAsync();

        await ApplyAsync(candidate, job.Id);
        var second = await ApplyAsync(candidate, job.Id);

        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
    }

    [Fact]
    public async Task Cannot_apply_after_cancelling_either()
    {
        var job = await (await Factory.NewCompanyAsync()).CreatePublishedJobAsync();
        var (candidate, _) = await NewCandidateAsync();
        var created = await (await ApplyAsync(candidate, job.Id)).ReadAsAsync<MyApplicationResponse>();
        await candidate.DeleteAsync($"/api/applications/{created.Id}", Ct);

        Assert.Equal(HttpStatusCode.Conflict, (await ApplyAsync(candidate, job.Id)).StatusCode);
    }

    [Fact]
    public async Task Closed_expired_paused_and_draft_jobs_do_not_accept_applications()
    {
        var company = await Factory.NewCompanyAsync();
        var closed = await company.CreatePublishedJobAsync();
        await company.ChangeStatusAsync(closed.Id, "Closed");
        var expired = await company.CreatePublishedJobAsync();
        await WithDbAsync(async db =>
        {
            var j = await db.Jobs.SingleAsync(x => x.Id == expired.Id, Ct);
            j.ApplicationDeadline = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(-3);
            await db.SaveChangesAsync(Ct);
        });
        var paused = await company.CreatePublishedJobAsync();
        await company.ChangeStatusAsync(paused.Id, "Paused");
        var draft = await company.CreateJobAsync(closed.Establishment.Id);
        var (candidate, _) = await NewCandidateAsync();

        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await ApplyAsync(candidate, closed.Id)).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await ApplyAsync(candidate, expired.Id)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await ApplyAsync(candidate, paused.Id)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await ApplyAsync(candidate, draft.Id)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await ApplyAsync(candidate, 999_999)).StatusCode);
    }

    [Fact]
    public async Task Only_candidates_can_apply()
    {
        var company = await Factory.NewCompanyAsync();
        var job = await company.CreatePublishedJobAsync();

        Assert.Equal(HttpStatusCode.Forbidden, (await ApplyAsync(company.Client, job.Id)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await ApplyAsync(CreateClient(), job.Id)).StatusCode);
    }

    [Fact]
    public async Task Company_sees_applicants_only_of_its_own_jobs()
    {
        var owner = await Factory.NewCompanyAsync();
        var other = await Factory.NewCompanyAsync();
        var job = await owner.CreatePublishedJobAsync();
        var (candidate, candidateAuth) = await NewCandidateAsync(withResume: true);
        await candidate.PutAsJsonAsync("/api/candidates/me", new
        {
            fullName = "Ana Candidata", phone = "48999990000", city = "Florianópolis", state = "SC",
            professionalSummary = "Atendente.", experiences = Array.Empty<object>(), educations = Array.Empty<object>(), skills = new[] { "Atendimento" },
        }, ApiTestClient.Json, Ct);
        var application = await (await ApplyAsync(candidate, job.Id, "Olá")).ReadAsAsync<MyApplicationResponse>();

        var list = await owner.Client.GetFromJsonAsync<JobApplicantsResponse>($"/api/jobs/{job.Id}/applications", ApiTestClient.Json, Ct);
        var details = await owner.Client.GetFromJsonAsync<ApplicationDetailsResponse>($"/api/applications/{application.Id}", ApiTestClient.Json, Ct);

        Assert.Equal("Ana Candidata", list!.Applications.Single().CandidateName);
        Assert.Equal(["Atendimento"], list.Applications.Single().Skills);
        Assert.Equal(candidateAuth.User.Email, details!.Candidate.Email);
        Assert.Equal("Olá", details.Message);
        Assert.Contains(ApplicationStatus.UnderReview, details.AllowedNextStatuses);

        Assert.Equal(HttpStatusCode.NotFound, (await other.Client.GetAsync($"/api/jobs/{job.Id}/applications", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.Client.GetAsync($"/api/applications/{application.Id}", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await candidate.GetAsync($"/api/jobs/{job.Id}/applications", Ct)).StatusCode);
    }

    [Fact]
    public async Task Company_moves_the_process_and_candidate_sees_the_update()
    {
        var company = await Factory.NewCompanyAsync();
        var job = await company.CreatePublishedJobAsync();
        var (candidate, _) = await NewCandidateAsync();
        var application = await (await ApplyAsync(candidate, job.Id)).ReadAsAsync<MyApplicationResponse>();

        foreach (var status in new[] { "UnderReview", "InSelection", "Approved" })
        {
            var r = await company.Client.PatchAsJsonAsync($"/api/applications/{application.Id}/status", new { status }, ApiTestClient.Json, Ct);
            Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        }

        var back = await company.Client.PatchAsJsonAsync($"/api/applications/{application.Id}/status", new { status = "Rejected" }, ApiTestClient.Json, Ct);
        var mine = await candidate.GetFromJsonAsync<List<MyApplicationResponse>>("/api/candidates/me/applications", ApiTestClient.Json, Ct);
        var dashboard = await company.Client.GetFromJsonAsync<Application.Companies.CompanyDashboardResponse>("/api/companies/me/dashboard", ApiTestClient.Json, Ct);

        Assert.Equal(HttpStatusCode.UnprocessableEntity, back.StatusCode); // finalizada
        Assert.Equal(ApplicationStatus.Approved, mine!.Single().Status);
        Assert.Equal(1, dashboard!.TotalApplications);
        Assert.Equal(0, dashboard.PendingApplications);
    }

    [Fact]
    public async Task Company_cannot_cancel_and_candidate_cannot_change_status()
    {
        var company = await Factory.NewCompanyAsync();
        var job = await company.CreatePublishedJobAsync();
        var (candidate, _) = await NewCandidateAsync();
        var application = await (await ApplyAsync(candidate, job.Id)).ReadAsAsync<MyApplicationResponse>();

        var companyCancels = await company.Client.PatchAsJsonAsync($"/api/applications/{application.Id}/status", new { status = "Cancelled" }, ApiTestClient.Json, Ct);
        var candidateApproves = await candidate.PatchAsJsonAsync($"/api/applications/{application.Id}/status", new { status = "Approved" }, ApiTestClient.Json, Ct);

        Assert.Equal(HttpStatusCode.UnprocessableEntity, companyCancels.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, candidateApproves.StatusCode);
    }

    [Fact]
    public async Task Candidate_cancels_own_application_only_while_open()
    {
        var company = await Factory.NewCompanyAsync();
        var job = await company.CreatePublishedJobAsync();
        var (candidate, _) = await NewCandidateAsync();
        var (stranger, _) = await NewCandidateAsync();
        var application = await (await ApplyAsync(candidate, job.Id)).ReadAsAsync<MyApplicationResponse>();

        Assert.Equal(HttpStatusCode.NotFound, (await stranger.DeleteAsync($"/api/applications/{application.Id}", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await candidate.DeleteAsync($"/api/applications/{application.Id}", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await candidate.DeleteAsync($"/api/applications/{application.Id}", Ct)).StatusCode);

        var list = await company.Client.GetFromJsonAsync<JobApplicantsResponse>($"/api/jobs/{job.Id}/applications", ApiTestClient.Json, Ct);
        Assert.Equal(ApplicationStatus.Cancelled, list!.Applications.Single().Status); // histórico preservado
    }

    [Fact]
    public async Task Resume_sent_with_application_is_visible_only_to_job_owner_and_candidate()
    {
        var owner = await Factory.NewCompanyAsync();
        var other = await Factory.NewCompanyAsync();
        var job = await owner.CreatePublishedJobAsync();
        var (candidate, _) = await NewCandidateAsync(withResume: true);
        var (stranger, _) = await NewCandidateAsync();
        var application = await (await ApplyAsync(candidate, job.Id)).ReadAsAsync<MyApplicationResponse>();

        var byOwner = await owner.Client.GetAsync($"/api/applications/{application.Id}/resume", Ct);
        Assert.Equal(HttpStatusCode.OK, byOwner.StatusCode);
        Assert.Equal(TestFiles.Pdf, await byOwner.Content.ReadAsByteArrayAsync(Ct));
        Assert.Equal(HttpStatusCode.OK, (await candidate.GetAsync($"/api/applications/{application.Id}/resume", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.Client.GetAsync($"/api/applications/{application.Id}/resume", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.GetAsync($"/api/applications/{application.Id}/resume", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await CreateClient().GetAsync($"/api/applications/{application.Id}/resume", Ct)).StatusCode);
    }

    [Fact]
    public async Task Replacing_the_profile_resume_keeps_the_one_sent_in_the_application()
    {
        var owner = await Factory.NewCompanyAsync();
        var job = await owner.CreatePublishedJobAsync();
        var (candidate, _) = await NewCandidateAsync(withResume: true);
        var application = await (await ApplyAsync(candidate, job.Id)).ReadAsAsync<MyApplicationResponse>();
        var newPdf = TestFiles.Pdf.Concat("\n%nova versao"u8.ToArray()).ToArray();

        await candidate.PostAsync("/api/candidates/me/resume", TestFiles.Form(newPdf, "novo.pdf", "application/pdf"), Ct);
        var sent = await owner.Client.GetAsync($"/api/applications/{application.Id}/resume", Ct);

        Assert.Equal(TestFiles.Pdf, await sent.Content.ReadAsByteArrayAsync(Ct));
    }

    [Fact]
    public async Task Job_details_tell_the_candidate_about_application_and_favorite()
    {
        var job = await (await Factory.NewCompanyAsync()).CreatePublishedJobAsync();
        var (candidate, _) = await NewCandidateAsync();

        var before = await candidate.GetFromJsonAsync<JobDetailsResponse>($"/api/jobs/{job.Id}", ApiTestClient.Json, Ct);
        var application = await (await ApplyAsync(candidate, job.Id)).ReadAsAsync<MyApplicationResponse>();
        await candidate.PostAsync($"/api/jobs/{job.Id}/favorite", null, Ct);
        var after = await candidate.GetFromJsonAsync<JobDetailsResponse>($"/api/jobs/{job.Id}", ApiTestClient.Json, Ct);
        var anonymous = await CreateClient().GetFromJsonAsync<JobDetailsResponse>($"/api/jobs/{job.Id}", ApiTestClient.Json, Ct);

        Assert.Equal(new JobViewerContext(false, null, null), before!.Viewer);
        Assert.Equal(new JobViewerContext(true, application.Id, ApplicationStatus.Submitted), after!.Viewer);
        Assert.Null(anonymous!.Viewer);
    }
}
