using OLDBRICK_STANJE_ARTIKALA_APP.Security;
using Xunit;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Tests
{
    // Task 021: backend ne sme da se pokrene sa pogresnom konfiguracijom
    public class StartupConfigGuardTests
    {
        private const string DevCs = "Host=aws-0-eu.pooler.supabase.com;Username=postgres.octnzauqwkdevref;Password=x;Database=postgres";
        private const string ProdCs = "Host=aws-0-eu.pooler.supabase.com;Username=postgres.jhyfrkxlqcprodref;Password=x;Database=postgres";
        private static readonly string Key32 = new string('k', 32);

        [Fact]
        public void Dev_baza_i_kljuc_prolaze()
        {
            Assert.Empty(StartupConfigGuard.Validate(DevCs, Key32, isDevelopment: true));
        }

        [Fact]
        public void Development_na_PROD_bazi_pada()
        {
            var errors = StartupConfigGuard.Validate(ProdCs, Key32, isDevelopment: true);
            Assert.Single(errors);
            Assert.Contains("PROD", errors[0]);
        }

        [Fact]
        public void Production_na_PROD_bazi_prolazi()
        {
            Assert.Empty(StartupConfigGuard.Validate(ProdCs, Key32, isDevelopment: false));
        }

        [Theory]
        [InlineData(null)]
        [InlineData("")]
        [InlineData("   ")]
        public void Bez_connection_stringa_pada(string? cs)
        {
            var errors = StartupConfigGuard.Validate(cs, Key32, isDevelopment: false);
            Assert.Single(errors);
            Assert.Contains("ConnectionStrings__DefaultConnection", errors[0]);
        }

        [Theory]
        [InlineData(null)]
        [InlineData("")]
        [InlineData("prekratak-kljuc")]
        public void Bez_ili_sa_kratkim_JWT_kljucem_pada(string? key)
        {
            var errors = StartupConfigGuard.Validate(DevCs, key, isDevelopment: true);
            Assert.Single(errors);
            Assert.Contains("Jwt:Key", errors[0]);
        }

        [Fact]
        public void Prazna_konfiguracija_javlja_obe_greske()
        {
            Assert.Equal(2, StartupConfigGuard.Validate(null, null, isDevelopment: false).Count);
        }
    }
}
