using OLDBRICK_STANJE_ARTIKALA_APP.DTOs.Analytics;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Services.Analytics
{
    /// <summary>Potrosnja jednog piva za jedan dan (vaga i POS), isto kao u dnevnom racunu.
    /// EndVaga/EndPos = uneto stanje na kraju dana (za sumnjive dane).</summary>
    public record DailyBeerRow(
        DateOnly Datum, int IdNaloga, int IdPiva, string Naziv, string Tip, float Vaga, float Pos,
        float EndVaga = 0, float EndPos = 0)
    {
        public float Odstupanje => Pos - Vaga;
        public bool IsKafa => Tip == "kafa";
    }

    /// <summary>HasPrev = postoji raniji nalog (prvi nalog u bazi nema od cega da racuna potrosnju).</summary>
    public record DailyDayInfo(DateOnly Datum, int IdNaloga, float Otpis, bool HasPrev = true);

    public class DailyConsumptionResult
    {
        public List<DailyDayInfo> Days { get; set; } = new();
        public List<DailyBeerRow> Rows { get; set; } = new();
    }

    public interface IAnalyticsService
    {
        Task<DailyConsumptionResult> GetDailyConsumptionAsync(DateOnly from, DateOnly to);
        Task<List<InventoryPeriodDto>> GetInventoryPeriodsAsync();
        Task<BeerConsumptionResponseDto> GetBeersAsync(DateOnly from, DateOnly to);
        Task<AnalyticsSummaryDto> GetSummaryAsync(DateOnly from, DateOnly to, DateOnly? compareFrom, DateOnly? compareTo);
        Task<TrendResponseDto> GetTrendAsync(DateOnly from, DateOnly to, string? bucket);
        Task<List<InventoryDifferenceDto>> GetInventoryDifferencesAsync(DateOnly datumPopisa);
        Task<List<SuspiciousDayDto>> GetSuspiciousDaysAsync(DateOnly from, DateOnly to);
        Task<WeekdaysResponseDto> GetWeekdaysAsync(DateOnly from, DateOnly to);
        Task<RestocksResponseDto> GetRestocksAsync(DateOnly from, DateOnly to);
        Task<StockResponseDto> GetStockAsync();
    }
}
