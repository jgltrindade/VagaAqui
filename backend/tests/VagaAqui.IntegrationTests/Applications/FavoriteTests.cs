using System.Net;
using System.Net.Http.Json;
using VagaAqui.Application.Applications;
using VagaAqui.IntegrationTests.Infrastructure;

namespace VagaAqui.IntegrationTests.Applications;

public sealed class FavoriteTests(VagaAquiApiFactory factory) : IntegrationTestBase(factory)
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private async Task<HttpClient> NewCandidateAsync() =>
        CreateClient().WithBearer((await CreateClient().RegisterCandidateAsync()).AccessToken);

    [Fact]
    public async Task Add_and_remove_are_idempotent()
    {
        var job = await (await Factory.NewCompanyAsync()).CreatePublishedJobAsync();
        var candidate = await NewCandidateAsync();

        Assert.Equal(HttpStatusCode.NoContent, (await candidate.PostAsync($"/api/jobs/{job.Id}/favorite", null, Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await candidate.PostAsync($"/api/jobs/{job.Id}/favorite", null, Ct)).StatusCode);
        var saved = await candidate.GetFromJsonAsync<List<FavoriteJobResponse>>("/api/candidates/me/favorites", ApiTestClient.Json, Ct);
        Assert.Equal([job.Id], saved!.Select(f => f.Job.Id));
        Assert.True(saved![0].IsAvailable);

        Assert.Equal(HttpStatusCode.NoContent, (await candidate.DeleteAsync($"/api/jobs/{job.Id}/favorite", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await candidate.DeleteAsync($"/api/jobs/{job.Id}/favorite", Ct)).StatusCode);
        Assert.Empty((await candidate.GetFromJsonAsync<List<FavoriteJobResponse>>("/api/candidates/me/favorites", ApiTestClient.Json, Ct))!);
    }

    [Fact]
    public async Task Saved_job_that_closes_stays_listed_as_unavailable()
    {
        var company = await Factory.NewCompanyAsync();
        var job = await company.CreatePublishedJobAsync();
        var candidate = await NewCandidateAsync();
        await candidate.PostAsync($"/api/jobs/{job.Id}/favorite", null, Ct);

        await company.ChangeStatusAsync(job.Id, "Closed");
        var saved = await candidate.GetFromJsonAsync<List<FavoriteJobResponse>>("/api/candidates/me/favorites", ApiTestClient.Json, Ct);

        Assert.False(saved!.Single().IsAvailable);
    }

    [Fact]
    public async Task Cannot_save_unavailable_jobs_and_only_candidates_can_save()
    {
        var company = await Factory.NewCompanyAsync();
        var draft = await company.CreateJobAsync((await company.CreateEstablishmentAsync()).Id);
        var published = await company.CreatePublishedJobAsync();
        var candidate = await NewCandidateAsync();

        Assert.Equal(HttpStatusCode.NotFound, (await candidate.PostAsync($"/api/jobs/{draft.Id}/favorite", null, Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await company.Client.PostAsync($"/api/jobs/{published.Id}/favorite", null, Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await CreateClient().PostAsync($"/api/jobs/{published.Id}/favorite", null, Ct)).StatusCode);
    }

    [Fact]
    public async Task Favorites_are_private_to_each_candidate()
    {
        var job = await (await Factory.NewCompanyAsync()).CreatePublishedJobAsync();
        var first = await NewCandidateAsync();
        var second = await NewCandidateAsync();
        await first.PostAsync($"/api/jobs/{job.Id}/favorite", null, Ct);

        Assert.Empty((await second.GetFromJsonAsync<List<FavoriteJobResponse>>("/api/candidates/me/favorites", ApiTestClient.Json, Ct))!);
    }
}
