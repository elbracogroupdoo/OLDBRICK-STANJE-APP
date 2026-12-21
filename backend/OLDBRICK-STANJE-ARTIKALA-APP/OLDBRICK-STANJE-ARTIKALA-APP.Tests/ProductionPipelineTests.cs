using System.Net;
using System.Net.Http.Headers;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using OLDBRICK_STANJE_ARTIKALA_APP.Entities;
using OLDBRICK_STANJE_ARTIKALA_APP.Services.Auth;
using Xunit;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Tests
{
    // Task 023: na PROD-u nema Swagger-a ni detaljnih gresaka; lokalno (Development) ih ima.
    // Baza je lazna adresa (port 1 na lokalnoj masini) — veza odmah pada, nista se ne salje nigde.
    public class ProductionPipelineTests
    {
        private const string UnreachableDb = "Host=127.0.0.1;Port=1;Database=x;Username=x;Password=x;Timeout=2";
        private static readonly string TestJwtKey = new string('t', 32);

        private static WebApplicationFactory<Program> Factory(string environment) =>
            new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            {
                b.UseEnvironment(environment);
                b.UseSetting("ConnectionStrings:DefaultConnection", UnreachableDb);
                b.UseSetting("Jwt:Key", TestJwtKey);
                b.UseSetting("Jwt:Issuer", "test-issuer");
                b.UseSetting("Jwt:Audience", "test-audience");
                // Poslednji izvor = najjaci: appsettings.Development.json (prava DEV baza) ne sme da pregazi
                b.ConfigureAppConfiguration((_, cfg) => cfg.AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["ConnectionStrings:DefaultConnection"] = UnreachableDb,
                    ["Jwt:Key"] = TestJwtKey,
                    ["Jwt:Issuer"] = "test-issuer",
                    ["Jwt:Audience"] = "test-audience",
                }));
            });

        // Admin endpointi traze ADMIN token (task 031); token pravi TokenService iz same aplikacije
        private static HttpClient AdminClient(WebApplicationFactory<Program> factory)
        {
            var tokens = factory.Services.CreateScope().ServiceProvider.GetRequiredService<ITokenService>();
            var token = tokens.CreateToken(new Users { Id = 1, Username = "admin", Role = "ADMIN" });
            var client = factory.CreateClient();
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
            return client;
        }

        [Fact]
        public async Task Production_nema_swagger()
        {
            using var factory = Factory("Production");
            var client = factory.CreateClient();

            Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync("/swagger/index.html")).StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync("/swagger/v1/swagger.json")).StatusCode);
        }

        [Fact]
        public async Task Development_ima_swagger()
        {
            using var factory = Factory("Development");
            var client = factory.CreateClient();

            Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/swagger/v1/swagger.json")).StatusCode);
        }

        [Fact]
        public async Task Production_greska_bez_detalja()
        {
            using var factory = Factory("Production");
            var client = AdminClient(factory);

            // Baza nije dostupna -> neocekivana greska u kontroleru
            var res = await client.GetAsync("/api/beers/allArticles");
            var body = await res.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.InternalServerError, res.StatusCode);
            Assert.Contains("Došlo je do greške na serveru.", body);
            Assert.DoesNotContain("Exception", body);
            Assert.DoesNotContain("   at ", body);   // stack trace
            Assert.DoesNotContain("Npgsql", body);
        }

        [Fact]
        public async Task Development_greska_sa_detaljima()
        {
            using var factory = Factory("Development");
            var client = AdminClient(factory);

            var res = await client.GetAsync("/api/beers/allArticles");
            var body = await res.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.InternalServerError, res.StatusCode);
            Assert.Contains("Exception", body);
        }

        [Fact]
        public async Task Health_radi_u_production()
        {
            using var factory = Factory("Production");
            var client = factory.CreateClient();

            Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/health")).StatusCode);
        }
    }
}
