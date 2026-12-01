namespace VagaAqui.Application.Common;

/// <summary>
/// Datas de negócio (prazo de candidatura, expiração) seguem o fuso de Brasília,
/// independentemente do fuso do servidor.
/// </summary>
public static class BrazilTime
{
    private static readonly TimeZoneInfo Zone = TimeZoneInfo.FindSystemTimeZoneById("America/Sao_Paulo");

    public static DateOnly Today(TimeProvider timeProvider) =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(timeProvider.GetUtcNow(), Zone).DateTime);

    /// <summary>Próximo instante (estritamente futuro) em que o relógio de Brasília marca <paramref name="hour"/>:00.</summary>
    public static DateTimeOffset NextAt(int hour, DateTimeOffset now)
    {
        ArgumentOutOfRangeException.ThrowIfNegative(hour);
        ArgumentOutOfRangeException.ThrowIfGreaterThan(hour, 23);

        var local = TimeZoneInfo.ConvertTime(now, Zone);
        var candidate = local.Date.AddHours(hour);
        if (candidate <= local.DateTime)
        {
            candidate = candidate.AddDays(1);
        }

        return new DateTimeOffset(candidate, Zone.GetUtcOffset(candidate));
    }
}
