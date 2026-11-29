using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc;
using VagaAqui.Application.Companies;
using VagaAqui.IntegrationTests.Infrastructure;

namespace VagaAqui.IntegrationTests.Companies;

public sealed class CompanyProfileTests(VagaAquiApiFactory factory) : IntegrationTestBase(factory)
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private static object Profile(string? cnpj = null, string? website = "https://padaria.exemplo.com") => new
    {
        legalName = "Pão Quente Alimentos Ltda",
        tradeName = "Padaria Pão Quente",
        cnpj,
        description = "Padaria de bairro.",
        website,
        phone = "(48) 3333-0000",
    };

    [Fact]
    public async Task Updates_profile_normalizing_cnpj_and_phone()
    {
        var company = await Factory.NewCompanyAsync();
        var cnpj = await UniqueValidCnpjAsync();

        var response = await company.Client.PutAsJsonAsync("/api/companies/me", Profile(cnpj), ApiTestClient.Json, Ct);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var profile = await response.ReadAsAsync<CompanyProfileResponse>();
        Assert.Equal("Padaria Pão Quente", profile.TradeName);
        Assert.Equal(new string(cnpj.Where(char.IsDigit).ToArray()), profile.Cnpj);
        Assert.Equal("4833330000", profile.Phone);
    }

    [Theory]
    [InlineData("11.222.333/0001-80")] // dígito verificador errado
    [InlineData("11.111.111/1111-11")] // repetido
    public async Task Rejects_invalid_cnpj(string cnpj)
    {
        var company = await Factory.NewCompanyAsync();

        var response = await company.Client.PutAsJsonAsync("/api/companies/me", Profile(cnpj), ApiTestClient.Json, Ct);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("Cnpj", (await response.ReadAsAsync<ValidationProblemDetails>()).Errors.Keys);
    }

    [Fact]
    public async Task Rejects_cnpj_already_used_by_another_company()
    {
        var first = await Factory.NewCompanyAsync();
        var second = await Factory.NewCompanyAsync();
        var cnpj = await UniqueValidCnpjAsync();
        await first.Client.PutAsJsonAsync("/api/companies/me", Profile(cnpj), ApiTestClient.Json, Ct);

        var response = await second.Client.PutAsJsonAsync("/api/companies/me", Profile(cnpj), ApiTestClient.Json, Ct);

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    [Fact]
    public async Task Rejects_website_without_protocol()
    {
        var company = await Factory.NewCompanyAsync();

        var response = await company.Client.PutAsJsonAsync("/api/companies/me", Profile(website: "javascript:alert(1)"), ApiTestClient.Json, Ct);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Logo_upload_is_validated_by_content_and_served_publicly()
    {
        var company = await Factory.NewCompanyAsync();

        var fake = await company.Client.PutAsync("/api/companies/me/logo", TestFiles.Form(TestFiles.FakePdf, "logo.png", "image/png"), Ct);
        Assert.Equal(HttpStatusCode.BadRequest, fake.StatusCode);

        var upload = await company.Client.PutAsync("/api/companies/me/logo", TestFiles.Form(TestFiles.Png, "logo.png", "image/png"), Ct);
        Assert.Equal(HttpStatusCode.OK, upload.StatusCode);
        var profile = await upload.ReadAsAsync<CompanyProfileResponse>();
        Assert.True(profile.HasLogo);

        var logo = await CreateClient().GetAsync($"/api/companies/{profile.Id}/logo", Ct);
        Assert.Equal(HttpStatusCode.OK, logo.StatusCode);
        Assert.Equal("image/png", logo.Content.Headers.ContentType?.MediaType);
        Assert.Equal("nosniff", logo.Headers.GetValues("X-Content-Type-Options").Single());
        Assert.Equal(TestFiles.Png, await logo.Content.ReadAsByteArrayAsync(Ct));

        Assert.Equal(HttpStatusCode.NoContent, (await company.Client.DeleteAsync("/api/companies/me/logo", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await CreateClient().GetAsync($"/api/companies/{profile.Id}/logo", Ct)).StatusCode);
    }

    /// <summary>Gera um CNPJ válido diferente a cada chamada (os testes compartilham o banco).</summary>
    private static int _cnpjSequence = Random.Shared.Next(10_000_000, 90_000_000);

    private static Task<string> UniqueValidCnpjAsync()
    {
        var baseDigits = $"{Interlocked.Increment(ref _cnpjSequence):D8}0001".Select(c => c - '0').ToList();
        int[] w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
        int[] w2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
        baseDigits.Add(CheckDigit(baseDigits, w1));
        baseDigits.Add(CheckDigit(baseDigits, w2));
        return Task.FromResult(string.Concat(baseDigits));

        static int CheckDigit(List<int> digits, int[] weights)
        {
            var remainder = weights.Select((w, i) => w * digits[i]).Sum() % 11;
            return remainder < 2 ? 0 : 11 - remainder;
        }
    }
}
