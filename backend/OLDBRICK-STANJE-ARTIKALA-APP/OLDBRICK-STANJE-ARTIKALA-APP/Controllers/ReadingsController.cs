using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OLDBRICK_STANJE_ARTIKALA_APP.DTOs.Readings;
using OLDBRICK_STANJE_ARTIKALA_APP.Services.Readings;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Controllers
{
    /// <summary>
    /// Ocitavanja konobara za admina (task 037): pregled po danu, slika, ispravka vrednosti.
    /// Za sada samo pracenje; kasnije AUTO/MANUAL upis u dnevno stanje.
    /// </summary>
    [Authorize(Roles = "ADMIN")]
    [Route("api/[controller]")]
    [ApiController]
    public class ReadingsController : ControllerBase
    {
        private readonly IKonobarReadingService _readings;

        public ReadingsController(IKonobarReadingService readings)
        {
            _readings = readings;
        }

        /// <summary>Ocitavanja za dan (beogradsko vreme), najnovija prva. Bez slika.</summary>
        [HttpGet]
        public async Task<ActionResult<List<ReadingListItemDto>>> ForDay([FromQuery] DateOnly? date)
        {
            var day = date ?? DateOnly.FromDateTime(DateTime.UtcNow);
            return Ok(await _readings.ListForDayAsync(day));
        }

        [HttpGet("{id:long}/image")]
        public async Task<IActionResult> Image(long id)
        {
            var bytes = await _readings.GetImageAsync(id);
            if (bytes is null) return NotFound();
            Response.Headers.CacheControl = "private, max-age=3600";
            return File(bytes, "image/jpeg");
        }

        /// <summary>Ispravka vrednosti (null = vrati na vrednost konobara).</summary>
        [HttpPut("{id:long}")]
        public async Task<ActionResult<ReadingListItemDto>> Update(long id, [FromBody] UpdateReadingDto dto)
        {
            try
            {
                var username = User.Identity?.Name ?? User.FindFirstValue(JwtRegisteredClaimNames.UniqueName);
                var updated = await _readings.UpdateAsync(id, dto, username);
                return updated is null ? NotFound() : Ok(updated);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }
    }
}
