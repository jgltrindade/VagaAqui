using VagaAqui.Domain.Entities;
using VagaAqui.Domain.Enums;
using VagaAqui.Domain.Exceptions;

namespace VagaAqui.UnitTests.Domain;

public sealed class JobRulesTests
{
    private static readonly DateOnly Today = new(2026, 11, 28);
    private static readonly DateTime Now = new(2026, 11, 28, 15, 0, 0, DateTimeKind.Utc);

    private static Job NewJob(JobStatus status = JobStatus.Draft, int deadlineInDays = 10, decimal latitude = -27.59m) => new()
    {
        Status = status,
        ApplicationDeadline = Today.AddDays(deadlineInDays),
        SalaryMin = 2000,
        SalaryMax = 3000,
        Establishment = new Establishment { Latitude = latitude, Longitude = -48.54m },
    };

    [Fact]
    public void Publishing_a_draft_sets_published_at_once()
    {
        var job = NewJob();

        job.ChangeStatus(JobStatus.Published, Today, Now);
        job.ChangeStatus(JobStatus.Paused, Today, Now);
        job.ChangeStatus(JobStatus.Published, Today, Now.AddDays(2));

        Assert.Equal(JobStatus.Published, job.Status);
        Assert.Equal(Now, job.PublishedAt);
    }

    [Theory]
    [InlineData(JobStatus.Draft, JobStatus.Paused)]
    [InlineData(JobStatus.Published, JobStatus.Draft)]
    [InlineData(JobStatus.Paused, JobStatus.Draft)]
    [InlineData(JobStatus.Closed, JobStatus.Published)]
    [InlineData(JobStatus.Closed, JobStatus.Paused)]
    [InlineData(JobStatus.Published, JobStatus.Published)]
    public void Rejects_invalid_transitions(JobStatus from, JobStatus to)
    {
        var job = NewJob(from);

        Assert.Throws<DomainException>(() => job.ChangeStatus(to, Today, Now));
        Assert.Equal(from, job.Status);
    }

    [Theory]
    [InlineData(JobStatus.Draft)]
    [InlineData(JobStatus.Published)]
    [InlineData(JobStatus.Paused)]
    public void Any_open_job_can_be_closed(JobStatus from)
    {
        var job = NewJob(from);

        job.ChangeStatus(JobStatus.Closed, Today, Now);

        Assert.Equal(JobStatus.Closed, job.Status);
        Assert.False(job.CanBeEdited);
    }

    [Fact]
    public void Cannot_publish_after_deadline_but_last_day_is_valid()
    {
        Assert.Throws<DomainException>(() => NewJob(deadlineInDays: -1).ChangeStatus(JobStatus.Published, Today, Now));

        var lastDay = NewJob(deadlineInDays: 0);
        lastDay.ChangeStatus(JobStatus.Published, Today, Now);
        Assert.True(lastDay.IsPubliclyVisible(Today));
        Assert.False(lastDay.IsPubliclyVisible(Today.AddDays(1)));
    }

    [Fact]
    public void Cannot_publish_without_valid_establishment_location()
    {
        var job = NewJob(latitude: 0m);
        job.Establishment.Longitude = 0m;

        var error = Assert.Throws<DomainException>(() => job.ChangeStatus(JobStatus.Published, Today, Now));
        Assert.Contains("localização", error.Message);
    }

    [Fact]
    public void Salary_min_cannot_exceed_max()
    {
        var job = NewJob();
        job.SalaryMin = 5000;

        Assert.Throws<DomainException>(job.EnsureValidSalaryRange);
    }

    [Fact]
    public void Only_published_and_not_expired_jobs_are_public()
    {
        Assert.False(NewJob(JobStatus.Draft).IsPubliclyVisible(Today));
        Assert.False(NewJob(JobStatus.Paused).IsPubliclyVisible(Today));
        Assert.False(NewJob(JobStatus.Published, deadlineInDays: -1).IsPubliclyVisible(Today));
        Assert.True(NewJob(JobStatus.Published).IsPubliclyVisible(Today));
    }
}
