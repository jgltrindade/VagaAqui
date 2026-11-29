using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using VagaAqui.Application.Common;
using VagaAqui.Application.Companies;
using VagaAqui.Application.Jobs;
using VagaAqui.Domain.Entities;
using VagaAqui.Domain.Enums;
using VagaAqui.IntegrationTests.Infrastructure;

namespace VagaAqui.IntegrationTests.Jobs;

public sealed class JobManagementTests(VagaAquiApiFactory factory) : IntegrationTestBase(factory)
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    [Fact]
    public async Task New_job_is_a_draft_linked_to_company_and_establishment()
    {
        var company = await Factory.NewCompanyAsync();
        var establishment = await company.CreateEstablishmentAsync();

        var job = await company.CreateJobAsync(establishment.Id);

        Assert.Equal(JobStatus.Draft, job.Status);
        Assert.Null(job.PublishedAt);
        Assert.Equal(establishment.Id, job.Establishment.Id);
        Assert.Equal(company.Auth.User.DisplayName, job.Company.TradeName);
        Assert.Equal("Atendimento ao Cliente", job.Category.Name);
    }

    [Fact]
    public async Task Draft_is_hidden_from_public_until_published()
    {
        var company = await Factory.NewCompanyAsync();
        var job = await company.CreateJobAsync((await company.CreateEstablishmentAsync()).Id);
        var anonymous = CreateClient();

        Assert.Equal(HttpStatusCode.NotFound, (await anonymous.GetAsync($"/api/jobs/{job.Id}", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await company.Client.GetAsync($"/api/jobs/{job.Id}", Ct)).StatusCode); // pré-visualização

        var published = await (await company.ChangeStatusAsync(job.Id, "Published")).ReadAsAsync<JobDetailsResponse>();

        Assert.Equal(JobStatus.Published, published.Status);
        Assert.NotNull(published.PublishedAt);
        Assert.Equal(HttpStatusCode.OK, (await anonymous.GetAsync($"/api/jobs/{job.Id}", Ct)).StatusCode);
    }

    [Fact]
    public async Task Expired_job_is_not_publicly_visible()
    {
        var company = await Factory.NewCompanyAsync();
        var job = await company.CreatePublishedJobAsync();
        await SetDeadlineAsync(job.Id, DateOnly.FromDateTime(DateTime.UtcNow).AddDays(-3));

        Assert.Equal(HttpStatusCode.NotFound, (await CreateClient().GetAsync($"/api/jobs/{job.Id}", Ct)).StatusCode);
        var ownerView = await company.Client.GetFromJsonAsync<JobDetailsResponse>($"/api/jobs/{job.Id}", ApiTestClient.Json, Ct);
        Assert.True(ownerView!.IsExpired);
    }

    [Fact]
    public async Task Cannot_publish_job_with_past_deadline()
    {
        var company = await Factory.NewCompanyAsync();
        var job = await company.CreateJobAsync((await company.CreateEstablishmentAsync()).Id);
        // -3 dias: independe da diferença entre UTC e o fuso de Brasília (o último dia do prazo ainda é válido).
        await SetDeadlineAsync(job.Id, DateOnly.FromDateTime(DateTime.UtcNow).AddDays(-3));

        var response = await company.ChangeStatusAsync(job.Id, "Published");

        Assert.Equal(HttpStatusCode.UnprocessableEntity, response.StatusCode);
    }

    [Fact]
    public async Task Cannot_publish_when_establishment_has_no_valid_location()
    {
        var company = await Factory.NewCompanyAsync();
        var establishment = await company.CreateEstablishmentAsync();
        var job = await company.CreateJobAsync(establishment.Id);
        // Simula dado legado sem geocodificação válida (a API não permite gravar assim).
        await WithDbAsync(async db =>
        {
            await db.Database.ExecuteSqlInterpolatedAsync(
                $"UPDATE Establishments SET Latitude = 0, Longitude = 0 WHERE Id = {establishment.Id}", Ct);
        });

        var response = await company.ChangeStatusAsync(job.Id, "Published");

        Assert.Equal(HttpStatusCode.UnprocessableEntity, response.StatusCode);
    }

    [Theory]
    [InlineData("Paused")] // só publicadas podem ser pausadas
    [InlineData("Draft")]  // mesmo status
    public async Task Rejects_invalid_status_transitions_from_draft(string target)
    {
        var company = await Factory.NewCompanyAsync();
        var job = await company.CreateJobAsync((await company.CreateEstablishmentAsync()).Id);

        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await company.ChangeStatusAsync(job.Id, target)).StatusCode);
    }

    [Fact]
    public async Task Published_job_can_be_paused_resumed_and_closed_and_closed_is_final()
    {
        var company = await Factory.NewCompanyAsync();
        var job = await company.CreatePublishedJobAsync();

        Assert.Equal(HttpStatusCode.OK, (await company.ChangeStatusAsync(job.Id, "Paused")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await CreateClient().GetAsync($"/api/jobs/{job.Id}", Ct)).StatusCode);
        var resumed = await (await company.ChangeStatusAsync(job.Id, "Published")).ReadAsAsync<JobDetailsResponse>();
        Assert.Equal(job.PublishedAt, resumed.PublishedAt); // mantém a data da primeira publicação

        Assert.Equal(HttpStatusCode.OK, (await company.ChangeStatusAsync(job.Id, "Closed")).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await company.ChangeStatusAsync(job.Id, "Published")).StatusCode);
        var edit = await company.Client.PutAsJsonAsync($"/api/jobs/{job.Id}", CompanyTestData.JobBody(job.Establishment.Id), ApiTestClient.Json, Ct);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, edit.StatusCode);
    }

    [Fact]
    public async Task Only_owner_company_can_edit_change_or_delete_a_job()
    {
        var owner = await Factory.NewCompanyAsync();
        var other = await Factory.NewCompanyAsync();
        var job = await owner.CreatePublishedJobAsync();
        var otherEstablishment = await other.CreateEstablishmentAsync();
        var candidate = CreateClient().WithBearer((await CreateClient().RegisterCandidateAsync()).AccessToken);

        Assert.Equal(HttpStatusCode.NotFound,
            (await other.Client.PutAsJsonAsync($"/api/jobs/{job.Id}", CompanyTestData.JobBody(otherEstablishment.Id), ApiTestClient.Json, Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.ChangeStatusAsync(job.Id, "Closed")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.Client.DeleteAsync($"/api/jobs/{job.Id}", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await candidate.DeleteAsync($"/api/jobs/{job.Id}", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await CreateClient().PostAsJsonAsync("/api/jobs", CompanyTestData.JobBody(1), ApiTestClient.Json, Ct)).StatusCode);
    }

    [Fact]
    public async Task Cannot_use_another_company_establishment()
    {
        var company = await Factory.NewCompanyAsync();
        var other = await Factory.NewCompanyAsync();
        var foreignEstablishment = await other.CreateEstablishmentAsync();

        var response = await company.Client.PostAsJsonAsync("/api/jobs", CompanyTestData.JobBody(foreignEstablishment.Id), ApiTestClient.Json, Ct);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Validates_salary_range_category_and_deadline()
    {
        var company = await Factory.NewCompanyAsync();
        var establishmentId = (await company.CreateEstablishmentAsync()).Id;

        var salary = CompanyTestData.JobBody(establishmentId);
        salary["salaryMin"] = 5000m;
        salary["salaryMax"] = 2000m;
        var category = CompanyTestData.JobBody(establishmentId);
        category["categoryId"] = 9999;
        var pastDeadline = CompanyTestData.JobBody(establishmentId, DateOnly.FromDateTime(DateTime.UtcNow).AddDays(-2));
        var remote = CompanyTestData.JobBody(establishmentId);
        remote.Remove("establishmentId"); // toda vaga precisa de um local físico

        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await company.Client.PostAsJsonAsync("/api/jobs", salary, ApiTestClient.Json, Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await company.Client.PostAsJsonAsync("/api/jobs", category, ApiTestClient.Json, Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await company.Client.PostAsJsonAsync("/api/jobs", pastDeadline, ApiTestClient.Json, Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await company.Client.PostAsJsonAsync("/api/jobs", remote, ApiTestClient.Json, Ct)).StatusCode);
    }

    [Fact]
    public async Task Updates_job_fields()
    {
        var company = await Factory.NewCompanyAsync();
        var job = await company.CreatePublishedJobAsync();
        var body = CompanyTestData.JobBody(job.Establishment.Id);
        body["title"] = "Atendente sênior";
        body["salaryMax"] = 3000m;

        var updated = await (await company.Client.PutAsJsonAsync($"/api/jobs/{job.Id}", body, ApiTestClient.Json, Ct)).ReadAsAsync<JobDetailsResponse>();

        Assert.Equal("Atendente sênior", updated.Title);
        Assert.Equal(3000m, updated.SalaryMax);
        Assert.Equal(JobStatus.Published, updated.Status);
    }

    [Fact]
    public async Task Job_with_applications_cannot_be_deleted_but_one_without_can()
    {
        var company = await Factory.NewCompanyAsync();
        var withApplication = await company.CreatePublishedJobAsync();
        var withoutApplication = await company.CreateJobAsync(withApplication.Establishment.Id);
        var candidate = await CreateClient().RegisterCandidateAsync();
        await WithDbAsync(async db =>
        {
            var candidateId = await db.Candidates.Where(c => c.UserId == candidate.User.Id).Select(c => c.Id).SingleAsync(Ct);
            db.Applications.Add(new JobApplication { CandidateId = candidateId, JobId = withApplication.Id, AppliedAt = DateTime.UtcNow, StatusUpdatedAt = DateTime.UtcNow });
            await db.SaveChangesAsync(Ct);
        });

        Assert.Equal(HttpStatusCode.Conflict, (await company.Client.DeleteAsync($"/api/jobs/{withApplication.Id}", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await company.Client.DeleteAsync($"/api/jobs/{withoutApplication.Id}", Ct)).StatusCode);
    }

    [Fact]
    public async Task Company_lists_its_jobs_in_any_status_and_dashboard_counts_them()
    {
        var company = await Factory.NewCompanyAsync();
        var establishmentId = (await company.CreateEstablishmentAsync()).Id;
        await company.CreateJobAsync(establishmentId);                                    // rascunho
        var published = await company.CreateJobAsync(establishmentId);
        await company.ChangeStatusAsync(published.Id, "Published");                       // ativa
        var paused = await company.CreateJobAsync(establishmentId);
        await company.ChangeStatusAsync(paused.Id, "Published");
        await company.ChangeStatusAsync(paused.Id, "Paused");                              // pausada
        var other = await Factory.NewCompanyAsync();
        await other.CreatePublishedJobAsync();                                             // não deve aparecer

        var all = await company.Client.GetFromJsonAsync<PagedResult<CompanyJobListItem>>("/api/companies/me/jobs", ApiTestClient.Json, Ct);
        var onlyPaused = await company.Client.GetFromJsonAsync<PagedResult<CompanyJobListItem>>("/api/companies/me/jobs?status=Paused", ApiTestClient.Json, Ct);
        var paged = await company.Client.GetFromJsonAsync<PagedResult<CompanyJobListItem>>("/api/companies/me/jobs?page=2&pageSize=2", ApiTestClient.Json, Ct);
        var dashboard = await company.Client.GetFromJsonAsync<CompanyDashboardResponse>("/api/companies/me/dashboard", ApiTestClient.Json, Ct);

        Assert.Equal(3, all!.TotalCount);
        Assert.Single(onlyPaused!.Items);
        Assert.Single(paged!.Items);
        Assert.Equal(new CompanyDashboardResponse(3, 1, 1, 1, 0, 1, 0, 0), dashboard);
    }

    [Fact]
    public async Task Categories_are_public()
    {
        var categories = await CreateClient().GetFromJsonAsync<List<CategoryResponse>>("/api/categories", ApiTestClient.Json, Ct);

        Assert.Contains(categories!, c => c.Slug == "tecnologia");
    }

    private Task SetDeadlineAsync(int jobId, DateOnly deadline) =>
        WithDbAsync(async db =>
        {
            var job = await db.Jobs.SingleAsync(j => j.Id == jobId, Ct);
            job.ApplicationDeadline = deadline;
            await db.SaveChangesAsync(Ct);
        });
}
