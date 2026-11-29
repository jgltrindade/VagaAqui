using VagaAqui.Domain.Common;

namespace VagaAqui.UnitTests.Domain;

public sealed class GeoCoordinateTests
{
    [Theory]
    [InlineData(-27.5949, -48.5482, true)]
    [InlineData(90, 180, true)]
    [InlineData(-90, -180, true)]
    [InlineData(90.0001, 0, false)]
    [InlineData(0, -180.0001, false)]
    [InlineData(0, 0, false)]
    [InlineData(double.NaN, 10, false)]
    public void IsValid_checks_ranges_and_rejects_null_island(double latitude, double longitude, bool expected)
    {
        Assert.Equal(expected, GeoCoordinate.IsValid(latitude, longitude));
    }

    [Theory]
    [InlineData("SC", true)]
    [InlineData("sp", true)]
    [InlineData("XX", false)]
    [InlineData(null, false)]
    public void BrazilianStates_validates_acronyms(string? state, bool expected)
    {
        Assert.Equal(expected, BrazilianStates.IsValid(state));
    }
}
