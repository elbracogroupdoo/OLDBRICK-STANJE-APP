using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using OLDBRICK_STANJE_ARTIKALA_APP.Data;
using OLDBRICK_STANJE_ARTIKALA_APP.DTOs.Konobar;
using OLDBRICK_STANJE_ARTIKALA_APP.DTOs.Readings;
using OLDBRICK_STANJE_ARTIKALA_APP.Services.Readings;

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

        /// <summary>
        /// Ocitavanje iz skenera (vaga ili brojac) sa slikom (task 037). Konobar moze da izmeni
        /// prepoznatu vrednost pre slanja; admin ih vidi u /api/readings.
        /// </summary>
        [HttpPost("readings")]
        [RequestSizeLimit(1_000_000)]
        public async Task<ActionResult<CreatedReadingDto>> CreateReading(
            [FromBody] CreateReadingDto dto, [FromServices] IKonobarReadingService readings)
        {
            try
            {
                var id = await readings.CreateAsync(dto, CurrentUserId(), CurrentUsername());
                return Ok(new CreatedReadingDto { Id = id });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (DuplicateReadingException ex)
            {
                return Conflict(new { message = ex.Message });
            }
            catch (DbUpdateException ex) when (ex.InnerException is Npgsql.PostgresException { SqlState: "23505" })
            {
                // isto slanje dva puta u istom trenutku: jedinstveni indeks u bazi (sql/037c)
                return Conflict(new { message = "Za ovo pivo je već poslato za taj dan." });
            }
        }

        private long? CurrentUserId()
        {
            var idValue = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue(JwtRegisteredClaimNames.Sub);
            return long.TryParse(idValue, out var id) ? id : null;
        }

        private string? CurrentUsername() =>
            User.Identity?.Name ?? User.FindFirstValue(JwtRegisteredClaimNames.UniqueName);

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
