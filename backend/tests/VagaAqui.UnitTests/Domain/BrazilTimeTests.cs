using VagaAqui.Application.Common;

namespace VagaAqui.UnitTests.Domain;

public sealed class BrazilTimeTests
{
    [Fact]
    public void Next_reset_is_later_the_same_day_when_the_hour_has_not_passed_in_Brasilia()
    {
        // 05:00 UTC = 02:00 em Brasília (UTC-3).
        var next = BrazilTime.NextAt(4, new DateTimeOffset(2026, 12, 1, 5, 0, 0, TimeSpan.Zero));

        Assert.Equal(new DateTimeOffset(2026, 12, 1, 7, 0, 0, TimeSpan.Zero), next.ToUniversalTime());
    }

    [Fact]
    public void Next_reset_is_the_next_day_when_the_hour_has_passed_or_is_now()
    {
        // 07:00 UTC = 04:00 em Brasília: a restauração de hoje já começou, a próxima é amanhã.
        var atReset = BrazilTime.NextAt(4, new DateTimeOffset(2026, 12, 1, 7, 0, 0, TimeSpan.Zero));
        // 02:00 UTC do dia 2 ainda é 23:00 do dia 1 em Brasília.
        var lateNight = BrazilTime.NextAt(4, new DateTimeOffset(2026, 12, 2, 2, 0, 0, TimeSpan.Zero));

        Assert.Equal(new DateTimeOffset(2026, 12, 2, 7, 0, 0, TimeSpan.Zero), atReset.ToUniversalTime());
        Assert.Equal(new DateTimeOffset(2026, 12, 2, 7, 0, 0, TimeSpan.Zero), lateNight.ToUniversalTime());
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(24)]
    public void Rejects_invalid_hours(int hour) =>
        Assert.Throws<ArgumentOutOfRangeException>(() => BrazilTime.NextAt(hour, DateTimeOffset.UtcNow));
}
