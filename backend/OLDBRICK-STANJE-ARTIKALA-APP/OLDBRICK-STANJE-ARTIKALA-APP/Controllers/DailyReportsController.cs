using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using OLDBRICK_STANJE_ARTIKALA_APP.DTOs.Beers;
using OLDBRICK_STANJE_ARTIKALA_APP.DTOs.DailyReports;
using OLDBRICK_STANJE_ARTIKALA_APP.DTOs.RangeReports;
using OLDBRICK_STANJE_ARTIKALA_APP.Entities;
using OLDBRICK_STANJE_ARTIKALA_APP.Services.BeerServices;
using OLDBRICK_STANJE_ARTIKALA_APP.Services.DailyReports;
using static Microsoft.EntityFrameworkCore.DbLoggerCategory;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Controllers
{
    // Admin deo; konobar (USER) nema pristup (task 031)
    [Authorize(Roles = "ADMIN")]
    [Route("api/[controller]")]
    [ApiController]
    public class DailyReportsController : ControllerBase
    {

        private readonly IDailyReportService _dailyReport;
        private readonly IDailyBeerStateService _stateService;
        private readonly IProsutoService _prosutoService;

        public DailyReportsController(IDailyReportService dailyReport, IDailyBeerStateService stateService,
            IProsutoService prosutoService)
        {
            _dailyReport = dailyReport;
            _stateService = stateService;
            _prosutoService = prosutoService;
        }

        [HttpPost("for-date")]
        public async Task<IActionResult> CreateForDate([FromBody] GetOrCreateDailyReportDto dto)
        {
            var result = await _dailyReport.CreateByDateAsync(dto.Datum);
            return Ok(result);
        }
        [HttpGet("use-date")]
        public async Task<ActionResult<DailyReportResponseDto>> GetByDate(
    [FromQuery] DateOnly datum)
        {
            try
            {
                var result = await _dailyReport.GetByDateAsync(datum);
                return Ok(result);
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(ex.Message);
            }
        }


        [HttpPost("{idNaloga:int}/states")]
        public async Task<IActionResult> UpsertStates(int idNaloga, [FromBody] List<UpsertDailyBeerStateDto> items)
        {
            try
            {
                var saved = await _stateService.UpsertForReportAsync(idNaloga, items);
                return Ok(saved);
            }
            catch(ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
        }

        [HttpPost("{idNaloga:int}/calculate-prosuto")]
        public async Task<IActionResult> CalculateProsuto(int idNaloga)
        {
            try
            {
                var res = await _prosutoService.CalculateAndSaveAsync(idNaloga);
                return Ok(res);
            }catch(ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
        }
        [HttpPut("{idNaloga}/prosuto-kanta")]
        public async Task<IActionResult> UpdateProsutoKanta(int idNaloga, [FromBody] ProsutoKantaDto dto)
        {
            await _prosutoService.UpdateProsutoKantaAsync(idNaloga, dto.ProsutoKanta);
            return NoContent();
        }

        [HttpPut("{idNaloga:int}/prosuto-kanta/recalculate")]
        public async Task<ActionResult<ProsutoResultDto>> UpdateProsutoKantaRecalculate(
            int idNaloga,
            [FromBody] ProsutoKantaDto dto)
        {
            var result = await _prosutoService.UpdateProsutoKantaAndRecalculateAsync(idNaloga, dto.ProsutoKanta);
            return Ok(result);
        }

        [HttpGet("{idNaloga:int}/state")]
        public async Task<ActionResult<ProsutoResultDto>> GetStates(int idNaloga)
        {
            var result = await _prosutoService.GetAllStatesByIdNaloga(idNaloga);
            return Ok(result);
        }

        [HttpPost("{idNaloga}/calculate-prosuto-razlika")]
        public async Task<IActionResult> CalculateProsutoRazlika(int idNaloga)
        {
            var razlika = await _prosutoService.CalculateAndSaveProsutoRazlikaAsync(idNaloga);
            return Ok(new
            {
                idNaloga,
                prosutoRazlika = razlika
            });
        }
        [HttpGet("dates")]
        public async Task<IActionResult> GetAllReportDates()
        {
            var dates = await _dailyReport.GetAllDatesNalogaAsync();
            return Ok(dates);
        }

        [HttpGet("by-date")]
        public async Task<IActionResult> GetToday([FromQuery] DateOnly date)
        {
            var result = await _dailyReport.GetTodayAsync(date);

            if (result == null)
                return NotFound();

            return Ok(result);
        }

        [HttpGet("ids-by-range")]
        public async Task<IActionResult> GetIdsByRange([FromQuery] DateOnly from,  [FromQuery] DateOnly to)
        {
            var ids = await _dailyReport.GetReportIdsForRangeAsync(from, to);
            
            return Ok(ids);
        }

        [HttpGet("total-by-range")]
        public async Task<IActionResult> GetTotalsByRange([FromQuery] DateOnly from, [FromQuery] DateOnly to)
        {
            var ids = await _dailyReport.GetReportIdsForRangeAsync(from, to);

            var (measured, app) = await _dailyReport.GetTotalsForRangeAsync(ids);

            return Ok(new
            {
                from,
                to,
                totalMEasuredProsuto = measured,
                totalAppProsuto = app,
                totalDifference = app - measured
            });

        }

        [HttpGet("range-report-for-oneBeer")]
        public async Task<ActionResult<BeerProsutoByBeerDto>> GetRangeReportForBeer(
            [FromQuery] DateOnly from,
            [FromQuery] DateOnly to)
        {
            if (from > to) return BadRequest("From datum ne sme biti posle To datuma.");

            var ids = await _dailyReport.GetReportIdsForRangeAsync(from, to);

            var result = await _dailyReport.GetAppProsutoByBeerForRangeAsync(ids);

            return Ok(result);
        }

        [HttpPost("{idNaloga}/calculate-prosuto-for-each-beer")]
        public async Task<IActionResult> CalculateProsutoForEachBeer(int idNaloga)
        {
            var updated = await _prosutoService.CalculateAndUpdateProsutoForReportAsync(idNaloga);
            return Ok(updated);
        }

        [HttpPatch("{idNaloga}/states/{idPiva}/add")]
        public async Task<IActionResult> AddBeerQuantity(int idNaloga, int idPiva, [FromBody] AddBeerQuantityDto dto)
        {
            var updatedBeer = await _stateService.AddQuantityAsync(idNaloga, idPiva, dto.Kolicina);


            if (updatedBeer == null)
            {
                return NotFound($"Ne postoji stanje za IdNaloga={idNaloga} i IdPiva={idPiva}.");
            }
            return Ok(updatedBeer);
        }

        [HttpPatch("{idNaloga}/states/add-batch")]
        public async Task<ActionResult<List<DailyBeerState>>> AddBeerQuantityBatch(int idNaloga, [FromBody] List<AddMoreBeerQuantityDto> items)
        {
            try
            {
                var result = await _stateService.AddQuantityBatchAsync(idNaloga, items);
                return Ok(result);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(ex.Message);
            }
        }

        [HttpDelete("{idNaloga:int}")]
        public async Task<IActionResult> Delete(int idNaloga)
        {
            await _stateService.DeleteReportAsync(idNaloga);
            return NoContent(); // 204
        }

        [HttpPatch("{idNaloga:int}/states")]
        public async Task<ActionResult<ProsutoResultDto>> UpdateStates(
         int idNaloga,
            [FromBody] List<UpdateDailyBeerStateDto> items)
        {
            var result = await _stateService.UpdateStatesAndRecalculateAsync(idNaloga, items);
            return Ok(result);
        }

        [HttpPost("{idNaloga:int}/recalculate-prosuto-jednog-piva")]
        public async Task<IActionResult> RecalculateProsutoJednogPiva([FromRoute] int idNaloga)
        {
            if (idNaloga <= 0) return BadRequest("IdNaloga nije validan.");

            await _dailyReport.RecalculateProsutoJednogPivaAsync(idNaloga);

            return NoContent();
        }

        [HttpGet("{idNaloga}/total-potrosnja-VAGA-POS")]
        public async Task<ActionResult<TotalPotrosnjaDto>> GetTotalPotrosnja(
    int idNaloga)
        {
            if (idNaloga <= 0)
                return BadRequest("IdNaloga nije validan.");

            var result = await _dailyReport
                .GetTotalPotrosnjaVagaAndPOS(idNaloga);

            return Ok(result);
        }

        [HttpGet("{idNaloga}/day-before-states")]
        public async Task<ActionResult<List<DayBeforeStateDto>>> GetDayBeforeStates(int idNaloga)
        {
            if (idNaloga <= 0)
                return BadRequest("IdNaloga nije validan.");

            var result = await _dailyReport.GetDayBeforeStates(idNaloga);

            return Ok(result); // moze biti prazna lista ako nema prethodnog dana
        }

        [HttpGet("{idNaloga:int}/totals-since-last-inventory")]
        public async Task<IActionResult> GetTotalsSinceLastInventory(int idNaloga)
        {
            var dto = await _dailyReport.GetTotalsSinceLastInventoryAsync(idNaloga);
            return Ok(dto);
        }

        [HttpPost("inventory-reset")]
        public async Task<IActionResult> CreateInventoryReset([FromBody] CreateInventoryResetDto dto)
        {
            try
            {
                var result = await _dailyReport.CreateInventoryDate(dto);
                return Ok(result);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
        }
        [HttpGet("inventory-reset/kesa-items")]
        public async Task<IActionResult> GetKesaItems([FromQuery] DateOnly datum)
        {
            try
            {
                var items = await _dailyReport.GetKesaitemsForDateAsync(datum);
                return Ok(items);
            }
            catch(ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
        }

        [HttpGet("report-dates")]
        public async Task<IActionResult> GetAllInventoryResetDates()
        {
            var dates = await _dailyReport.GetAllInventoryResetDatesAsync();
            return Ok(dates);
        }

        [HttpPost("cleaning-snapshots-upsert")]
        public async Task<ActionResult<DailyCleaningSnapshot>>
            UpsertCleaningSnapshots([FromBody] UpsertCleaningSnapshotDto dto)
        {
            var items = await _stateService.UpsertCleaningSnapshotAsync(dto);
            return Ok(items);
        }

        [HttpPost("cleaning-snapshots-upsert-batch")]
        public async Task<ActionResult<List<DailyCleaningSnapshot>>> UpsertBatch(
       [FromBody] UpsertCleaningSnapshotBatchDto dto)
        {
            var saved = await _stateService.UpsertCleaningSnapshotsBatchAsync(dto);
            return Ok(saved);
        }

    }

    

    }
