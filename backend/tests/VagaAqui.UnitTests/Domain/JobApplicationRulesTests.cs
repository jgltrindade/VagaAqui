using VagaAqui.Domain.Entities;
using VagaAqui.Domain.Enums;
using VagaAqui.Domain.Exceptions;

namespace VagaAqui.UnitTests.Domain;

public sealed class JobApplicationRulesTests
{
    private static readonly DateTime Now = new(2026, 11, 28, 12, 0, 0, DateTimeKind.Utc);

    private static JobApplication NewApplication(ApplicationStatus status = ApplicationStatus.Submitted) =>
        new() { Status = status, AppliedAt = Now.AddDays(-1), StatusUpdatedAt = Now.AddDays(-1) };

    [Theory]
    [InlineData(ApplicationStatus.Submitted, ApplicationStatus.UnderReview)]
    [InlineData(ApplicationStatus.Submitted, ApplicationStatus.Rejected)]
    [InlineData(ApplicationStatus.UnderReview, ApplicationStatus.InSelection)]
    [InlineData(ApplicationStatus.InSelection, ApplicationStatus.Approved)]
    [InlineData(ApplicationStatus.InSelection, ApplicationStatus.Rejected)]
    public void Company_moves_the_process_forward(ApplicationStatus from, ApplicationStatus to)
    {
        var application = NewApplication(from);

        application.ChangeStatusByCompany(to, Now);

        Assert.Equal(to, application.Status);
        Assert.Equal(Now, application.StatusUpdatedAt);
    }

    [Theory]
    [InlineData(ApplicationStatus.UnderReview, ApplicationStatus.Submitted)]   // não volta
    [InlineData(ApplicationStatus.InSelection, ApplicationStatus.UnderReview)] // não volta
    [InlineData(ApplicationStatus.Submitted, ApplicationStatus.Cancelled)]     // só o candidato cancela
    [InlineData(ApplicationStatus.Approved, ApplicationStatus.Rejected)]       // finalizada
    [InlineData(ApplicationStatus.Rejected, ApplicationStatus.Approved)]
    [InlineData(ApplicationStatus.Cancelled, ApplicationStatus.UnderReview)]
    [InlineData(ApplicationStatus.Submitted, ApplicationStatus.Submitted)]
    public void Company_cannot_go_back_cancel_or_change_finished_processes(ApplicationStatus from, ApplicationStatus to)
    {
        var application = NewApplication(from);

        Assert.Throws<DomainException>(() => application.ChangeStatusByCompany(to, Now));
        Assert.Equal(from, application.Status);
    }

    [Theory]
    [InlineData(ApplicationStatus.Submitted)]
    [InlineData(ApplicationStatus.UnderReview)]
    [InlineData(ApplicationStatus.InSelection)]
    public void Candidate_can_cancel_while_process_is_open(ApplicationStatus from)
    {
        var application = NewApplication(from);

        application.Cancel(Now);

        Assert.Equal(ApplicationStatus.Cancelled, application.Status);
        Assert.True(application.IsFinished);
    }

    [Theory]
    [InlineData(ApplicationStatus.Approved)]
    [InlineData(ApplicationStatus.Rejected)]
    [InlineData(ApplicationStatus.Cancelled)]
    public void Candidate_cannot_cancel_finished_process(ApplicationStatus from)
    {
        Assert.Throws<DomainException>(() => NewApplication(from).Cancel(Now));
    }
}
