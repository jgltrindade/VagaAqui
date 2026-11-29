using System.Net;
using System.Text;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using VagaAqui.Application.Common.Exceptions;
using VagaAqui.Application.Geocoding;
using VagaAqui.Infrastructure.Geocoding;

namespace VagaAqui.UnitTests.Geocoding;

public sealed class NominatimProviderTests
{
    private const string SampleResponse =
        """
        [{
          "lat": "-27.5966123456", "lon": "-48.5499876543",
          "display_name": "Rua Felipe Schmidt, Centro, Florianópolis, Santa Catarina, Brasil",
          "address": {
            "road": "Rua Felipe Schmidt", "house_number": "300", "suburb": "Centro",
            "city": "Florianópolis", "ISO3166-2-lvl4": "BR-SC", "postcode": "88010-001"
          }
        }]
        """;

    private sealed class StubHandler(HttpStatusCode status, string body) : HttpMessageHandler
    {
        public HttpRequestMessage? LastRequest { get; private set; }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            LastRequest = request;
            return Task.FromResult(new HttpResponseMessage(status) { Content = new StringContent(body, Encoding.UTF8, "application/json") });
        }
    }

    private static (NominatimGeocodingProvider Provider, StubHandler Handler) Create(HttpStatusCode status = HttpStatusCode.OK, string body = SampleResponse)
    {
        var options = Options.Create(new NominatimOptions { MinIntervalMilliseconds = 0 });
        var handler = new StubHandler(status, body);
        var client = new HttpClient(handler) { BaseAddress = new Uri(options.Value.BaseUrl) };
        var provider = new NominatimGeocodingProvider(
            client, options, new NominatimThrottle(options, TimeProvider.System), NullLogger<NominatimGeocodingProvider>.Instance);
        return (provider, handler);
    }

    [Fact]
    public async Task Maps_response_to_structured_result()
    {
        var (provider, _) = Create();

        var result = Assert.Single(await provider.SearchAsync("rua felipe schmidt", TestContext.Current.CancellationToken));

        Assert.Equal(-27.596612, result.Latitude);
        Assert.Equal(-48.549988, result.Longitude);
        Assert.Equal("Rua Felipe Schmidt", result.Street);
        Assert.Equal("Centro", result.Neighborhood);
        Assert.Equal("Florianópolis", result.City);
        Assert.Equal("SC", result.State);
        Assert.Equal("88010001", result.ZipCode);
    }

    [Fact]
    public async Task Sends_brazil_only_structured_query()
    {
        var (provider, handler) = Create();

        await provider.SearchStructuredAsync(
            new AddressQuery { Street = "Rua Felipe Schmidt", Number = "300", City = "Florianópolis", State = "SC", ZipCode = "88010001" },
            TestContext.Current.CancellationToken);

        var query = Uri.UnescapeDataString(handler.LastRequest!.RequestUri!.Query);
        Assert.Contains("street=300 Rua Felipe Schmidt", query);
        Assert.Contains("postalcode=88010-001", query);
        Assert.Contains("countrycodes=br", query);
        Assert.Contains("format=jsonv2", query);
    }

    [Fact]
    public async Task Provider_failure_becomes_external_service_exception()
    {
        var (provider, _) = Create(HttpStatusCode.ServiceUnavailable, "erro");

        await Assert.ThrowsAsync<ExternalServiceException>(() => provider.SearchAsync("centro", TestContext.Current.CancellationToken));
    }
}
