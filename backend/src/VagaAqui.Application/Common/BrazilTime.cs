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
}
