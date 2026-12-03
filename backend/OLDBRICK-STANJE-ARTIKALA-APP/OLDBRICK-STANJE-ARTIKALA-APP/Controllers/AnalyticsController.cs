using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OLDBRICK_STANJE_ARTIKALA_APP.Services.Analytics;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Controllers
{
    /// <summary>Statistika i analitika. Dostupno svakom prijavljenom korisniku (USER ili ADMIN).</summary>
    [Authorize]
    [Route("api/[controller]")]
    [ApiController]
    public class AnalyticsController : ControllerBase
    {
        private readonly IAnalyticsService _analytics;

        public AnalyticsController(IAnalyticsService analytics)
        {
            _analytics = analytics;
        }

        [HttpGet("inventory-periods")]
        public async Task<IActionResult> GetInventoryPeriods()
        {
            return Ok(await _analytics.GetInventoryPeriodsAsync());
        }

        [HttpGet("summary")]
        public async Task<IActionResult> GetSummary(
            [FromQuery] DateOnly from, [FromQuery] DateOnly to,
            [FromQuery] DateOnly? compareFrom, [FromQuery] DateOnly? compareTo)
        {
            try
            {
                return Ok(await _analytics.GetSummaryAsync(from, to, compareFrom, compareTo));
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        [HttpGet("beers")]
        public async Task<IActionResult> GetBeers([FromQuery] DateOnly from, [FromQuery] DateOnly to)
        {
            try
            {
                return Ok(await _analytics.GetBeersAsync(from, to));
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        [HttpGet("trend")]
        public async Task<IActionResult> GetTrend(
            [FromQuery] DateOnly from, [FromQuery] DateOnly to, [FromQuery] string? bucket)
        {
            try
            {
                return Ok(await _analytics.GetTrendAsync(from, to, bucket));
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        [HttpGet("inventory-differences")]
        public async Task<IActionResult> GetInventoryDifferences([FromQuery] DateOnly datum)
        {
            try
            {
                return Ok(await _analytics.GetInventoryDifferencesAsync(datum));
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }
    }
}
