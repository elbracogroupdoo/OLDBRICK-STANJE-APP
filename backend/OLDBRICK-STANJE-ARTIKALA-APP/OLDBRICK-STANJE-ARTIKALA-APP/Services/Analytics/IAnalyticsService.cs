using OLDBRICK_STANJE_ARTIKALA_APP.DTOs.Analytics;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Services.Analytics
{
    /// <summary>Potrosnja jednog piva za jedan dan (vaga i POS), isto kao u dnevnom racunu.</summary>
    public record DailyBeerRow(
        DateOnly Datum, int IdNaloga, int IdPiva, string Naziv, string Tip, float Vaga, float Pos)
    {
        public float Odstupanje => Pos - Vaga;
        public bool IsKafa => Tip == "kafa";
    }

    public record DailyDayInfo(DateOnly Datum, int IdNaloga, float Otpis);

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
    }
}
