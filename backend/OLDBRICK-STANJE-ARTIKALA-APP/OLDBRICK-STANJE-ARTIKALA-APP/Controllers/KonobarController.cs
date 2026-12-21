using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using OLDBRICK_STANJE_ARTIKALA_APP.Data;
using OLDBRICK_STANJE_ARTIKALA_APP.DTOs.Konobar;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Controllers
{
    /// <summary>
    /// Deo za konobare (task 031). USER vidi samo ovo; ADMIN ima pristup radi provere.
    /// Kasnije: slikanje vage i predlozi za admin potvrdu.
    /// </summary>
    [Authorize(Roles = "USER,ADMIN")]
    [Route("api/[controller]")]
    [ApiController]
    public class KonobarController : ControllerBase
    {
        private readonly AppDbContext _context;

        public KonobarController(AppDbContext context)
        {
            _context = context;
        }

        /// <summary>
        /// Aktivna piva (id + naziv) za skener: procitan naziv sa papirica se poredi sa ovim nazivima
        /// (task 032). Samo citanje; stanja i brojke ostaju u admin delu.
        /// </summary>
        [HttpGet("beers")]
        public async Task<ActionResult<List<KonobarBeerDto>>> ActiveBeers()
        {
            var beers = await _context.Beers
                .AsNoTracking()
                .Where(b => b.IsActive)
                .OrderBy(b => b.NazivPiva)
                .Select(b => new KonobarBeerDto { Id = b.Id, NazivPiva = b.NazivPiva })
                .ToListAsync();
            return Ok(beers);
        }

        [HttpGet("me")]
        public ActionResult<KonobarMeDto> Me()
        {
            var idValue = User.FindFirstValue(ClaimTypes.NameIdentifier)
                ?? User.FindFirstValue(JwtRegisteredClaimNames.Sub);

            return Ok(new KonobarMeDto
            {
                UserId = long.TryParse(idValue, out var id) ? id : 0,
                Username = User.Identity?.Name
                    ?? User.FindFirstValue(JwtRegisteredClaimNames.UniqueName),
                Role = User.FindFirstValue(ClaimTypes.Role)
            });
        }
    }
}
