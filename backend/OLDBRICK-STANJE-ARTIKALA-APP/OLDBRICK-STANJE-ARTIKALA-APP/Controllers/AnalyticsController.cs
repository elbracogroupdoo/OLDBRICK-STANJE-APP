using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OLDBRICK_STANJE_ARTIKALA_APP.Services.Analytics;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Controllers
{
    /// <summary>Statistika i analitika. Samo admin; konobar (USER) nema pristup (task 031).</summary>
    [Authorize(Roles = "ADMIN")]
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

        [HttpGet("suspicious-days")]
        public async Task<IActionResult> GetSuspiciousDays([FromQuery] DateOnly from, [FromQuery] DateOnly to)
        {
            try
            {
                return Ok(await _analytics.GetSuspiciousDaysAsync(from, to));
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        [HttpGet("weekdays")]
        public async Task<IActionResult> GetWeekdays([FromQuery] DateOnly from, [FromQuery] DateOnly to)
        {
            try
            {
                return Ok(await _analytics.GetWeekdaysAsync(from, to));
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        [HttpGet("restocks")]
        public async Task<IActionResult> GetRestocks([FromQuery] DateOnly from, [FromQuery] DateOnly to)
        {
            try
            {
                return Ok(await _analytics.GetRestocksAsync(from, to));
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        [HttpGet("stock")]
        public async Task<IActionResult> GetStock()
        {
            return Ok(await _analytics.GetStockAsync());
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
