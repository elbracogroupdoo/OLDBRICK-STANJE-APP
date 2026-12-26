using System.Net;
using System.Net.Http.Headers;
using System.Reflection;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using OLDBRICK_STANJE_ARTIKALA_APP.Controllers;
using OLDBRICK_STANJE_ARTIKALA_APP.Entities;
using OLDBRICK_STANJE_ARTIKALA_APP.Services.Auth;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Tests
{
    // Task 031: konobar (USER) ne sme da ima pristup admin delu API-ja.
    public class RoleAccessTests
    {
        // Kontroleri koji namerno nisu samo za admina
        private static readonly Type[] NotAdminOnly = { typeof(AuthController), typeof(KonobarController) };

        private static IEnumerable<Type> AllControllers() =>
            typeof(Program).Assembly.GetTypes()
                .Where(t => !t.IsAbstract && typeof(ControllerBase).IsAssignableFrom(t));

        private static IEnumerable<MethodInfo> Actions(Type controller) =>
            controller.GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly)
                .Where(m => !m.IsSpecialName && m.GetCustomAttribute<NonActionAttribute>() == null);

        public static IEnumerable<object[]> AdminControllers() =>
            AllControllers().Where(t => !NotAdminOnly.Contains(t)).Select(t => new object[] { t.Name });

        [Theory]
        [MemberData(nameof(AdminControllers))]
        public void Svaka_akcija_admin_kontrolera_trazi_ADMIN(string controllerName)
        {
            var controller = AllControllers().Single(t => t.Name == controllerName);
            var classAuth = controller.GetCustomAttributes<AuthorizeAttribute>().ToList();

            foreach (var action in Actions(controller))
            {
                Assert.True(action.GetCustomAttribute<AllowAnonymousAttribute>() == null,
                    $"{controllerName}.{action.Name} ima [AllowAnonymous]");

                var auth = classAuth.Concat(action.GetCustomAttributes<AuthorizeAttribute>()).ToList();
                Assert.True(auth.Count > 0, $"{controllerName}.{action.Name} nema [Authorize]");

                // Bar jedan [Authorize] mora da dozvoli samo ADMIN (vise atributa se kombinuje sa AND)
                Assert.True(auth.Any(a => a.Roles != null &&
                        a.Roles.Split(',').Select(r => r.Trim()).SequenceEqual(new[] { "ADMIN" })),
                    $"{controllerName}.{action.Name} nije ograniceno samo na ADMIN");
            }
        }

        [Fact]
        public void Postoje_admin_kontroleri_za_proveru()
        {
            var names = AdminControllers().Select(x => (string)x[0]).ToList();
            Assert.Contains(nameof(BeersController), names);
            Assert.Contains(nameof(DailyReportsController), names);
            Assert.Contains(nameof(RestockController), names);
            Assert.Contains(nameof(AnalyticsController), names);
            Assert.Contains(nameof(UsersController), names);
            Assert.Contains(nameof(ReadingsController), names);
        }

        // ---------- Pravi HTTP zahtevi kroz celu aplikaciju (baza se ne koristi) ----------

        public static IEnumerable<object[]> AdminEndpoints() => new[]
        {
            new object[] { "/api/Beers/allArticles" },
            new object[] { "/api/DailyReports/use-date?datum=2025-01-01" },
            new object[] { "/api/Restock/nalog/1/restocks" },
            new object[] { "/api/Analytics/stock" },
            new object[] { "/api/Readings?date=2025-01-01" },
            new object[] { "/api/Readings/1/image" },
        };

        [Theory]
        [MemberData(nameof(AdminEndpoints))]
        public async Task Admin_endpoint_bez_tokena_vraca_401(string url)
        {
            using var app = new TestApp();
            var res = await app.CreateClient().GetAsync(url);
            Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
        }

        [Theory]
        [MemberData(nameof(AdminEndpoints))]
        public async Task Admin_endpoint_sa_USER_tokenom_vraca_403(string url)
        {
            using var app = new TestApp();
            var res = await app.Client("USER").GetAsync(url);
            Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
        }

        [Theory]
        [InlineData("USER")]
        [InlineData("ADMIN")]
        public async Task Konobar_me_radi_za_USER_i_ADMIN(string role)
        {
            using var app = new TestApp();
            var res = await app.Client(role, "pera").GetAsync("/api/Konobar/me");

            Assert.Equal(HttpStatusCode.OK, res.StatusCode);
            var body = await res.Content.ReadAsStringAsync();
            Assert.Contains("\"username\":\"pera\"", body);
            Assert.Contains($"\"role\":\"{role}\"", body);
        }

        [Theory]
        [InlineData("/api/Konobar/me")]
        [InlineData("/api/Konobar/beers")]
        public async Task Konobar_bez_tokena_vraca_401(string url)
        {
            using var app = new TestApp();
            var res = await app.CreateClient().GetAsync(url);
            Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
        }

        // Task 037: slanje ocitavanja trazi prijavu
        [Fact]
        public async Task Konobar_slanje_ocitavanja_bez_tokena_vraca_401()
        {
            using var app = new TestApp();
            var res = await app.CreateClient().PostAsync("/api/Konobar/readings",
                new StringContent("{\"vrsta\":\"vaga\",\"vrednost\":1}", System.Text.Encoding.UTF8, "application/json"));
            Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
        }

        // Task 032: skener poredi procitan naziv sa aktivnim pivima
        [Fact]
        public async Task Konobar_beers_vraca_samo_aktivna_piva_po_nazivu()
        {
            using var env = new TestEnv();
            env.AddBeer("Stara cigla IPA", "kesa");
            env.AddBeer("Kozel tamno", "kesa", active: false);
            env.AddBeer("Paulaner svetli", "kesa");

            var result = await new KonobarController(env.Ctx).ActiveBeers();

            var ok = Assert.IsType<OkObjectResult>(result.Result);
            var beers = Assert.IsType<List<DTOs.Konobar.KonobarBeerDto>>(ok.Value);
            Assert.Equal(new[] { "Paulaner svetli", "Stara cigla IPA" }, beers.Select(b => b.NazivPiva));
        }

        /// <summary>
        /// Aplikacija u memoriji. Connection string je lazan (nijedan od ovih zahteva ne ide u bazu),
        /// JWT kljuc je testni. Token pravi pravi TokenService iz aplikacije.
        /// </summary>
        private sealed class TestApp : WebApplicationFactory<Program>
        {
            private static readonly Dictionary<string, string?> Settings = new()
            {
                ["ConnectionStrings:DefaultConnection"] = "Host=127.0.0.1;Port=1;Database=x;Username=x;Password=x;Timeout=2",
                ["Jwt:Key"] = new string('t', 48),
                ["Jwt:Issuer"] = "test-issuer",
                ["Jwt:Audience"] = "test-audience",
                ["Jwt:ExpireMinutes"] = "60",
            };

            protected override void ConfigureWebHost(IWebHostBuilder builder)
            {
                builder.UseEnvironment("Development");
                foreach (var kv in Settings) builder.UseSetting(kv.Key, kv.Value);
                // Poslednji izvor = najjaci: appsettings.Development.json (prava DEV baza) ne sme da pregazi
                builder.ConfigureAppConfiguration((_, cfg) => cfg.AddInMemoryCollection(Settings));
            }

            public HttpClient Client(string role, string username = "test")
            {
                var tokens = Services.CreateScope().ServiceProvider.GetRequiredService<ITokenService>();
                var token = tokens.CreateToken(new Users { Id = 7, Username = username, Role = role });

                var client = CreateClient();
                client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
                return client;
            }
        }
    }
}
