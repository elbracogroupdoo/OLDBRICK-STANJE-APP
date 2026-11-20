using OLDBRICK_STANJE_ARTIKALA_APP.DTOs.Beers;
using OLDBRICK_STANJE_ARTIKALA_APP.Entities;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Services.BeerServices
{
    public interface ITapBaselineService
    {
        // Za racunanje: pivo -> zbir pocetaka po tocilicama (samo kesa koja ima tocilice)
        Task<Dictionary<int, TapBaselineResult>> GetForReportAsync(
            int idNaloga, DateOnly datum, IEnumerable<DailyBeerState> states);

        // Za unos: pivo -> pocetne vrednosti po tocilicama
        Task<Dictionary<int, List<TapDto>>> GetForEntryAsync(
            int idNaloga, DateOnly datum, Dictionary<int, int> brojTocilicaByBeer);
    }
}
