using System.IdentityModel.Tokens.Jwt;
using OLDBRICK_STANJE_ARTIKALA_APP.Entities;
using OLDBRICK_STANJE_ARTIKALA_APP.Security;
using OLDBRICK_STANJE_ARTIKALA_APP.Services.Auth;
using Xunit;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Tests
{
    // Task 024: sesija traje godinu dana (Jwt:ExpireMinutes = 525600), da korisnik ne ispada iz Analitike
    public class TokenExpiryTests
    {
        private static JwtSecurityToken Create(int expireMinutes)
        {
            var settings = new JwtSettings
            {
                Key = new string('k', 32),
                Issuer = "oldbrick-api",
                Audience = "oldbrick-client",
                ExpireMinutes = expireMinutes,
            };
            var user = new Users { Id = 1, Username = "test", Role = "USER" };
            var jwt = new TokenService(settings).CreateToken(user);
            return new JwtSecurityTokenHandler().ReadJwtToken(jwt);
        }

        [Fact]
        public void Token_vazi_godinu_dana()
        {
            var token = Create(525600);
            var expected = DateTime.UtcNow.AddDays(365);

            Assert.InRange(token.ValidTo, expected.AddMinutes(-1), expected.AddMinutes(1));
        }

        [Fact]
        public void Trajanje_prati_podesavanje()
        {
            var token = Create(120);
            var expected = DateTime.UtcNow.AddHours(2);

            Assert.InRange(token.ValidTo, expected.AddMinutes(-1), expected.AddMinutes(1));
        }

        // Task 029: bez Jwt:ExpireMinutes na serveru token je isticao odmah po prijavi
        [Theory]
        [InlineData(0)]
        [InlineData(-5)]
        public void Bez_podesavanja_token_vazi_godinu_dana(int expireMinutes)
        {
            var token = Create(expireMinutes);
            var expected = DateTime.UtcNow.AddDays(365);

            Assert.InRange(token.ValidTo, expected.AddMinutes(-1), expected.AddMinutes(1));
        }
    }
}
