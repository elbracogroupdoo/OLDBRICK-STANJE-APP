using Microsoft.EntityFrameworkCore;
using OLDBRICK_STANJE_ARTIKALA_APP.Data;
using OLDBRICK_STANJE_ARTIKALA_APP.DTOs.Beers;
using OLDBRICK_STANJE_ARTIKALA_APP.Entities;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Services.BeerServices
{
    public class TapBaselineResult
    {
        public float StartSum { get; set; }
        public List<TapDto> Taps { get; set; } = new();
    }

   

    public class TapBaselineService : ITapBaselineService
    {
        private readonly AppDbContext _context;
        public TapBaselineService(AppDbContext context) { _context = context; }

        private sealed class Prev
        {
            public Dictionary<int, Dictionary<int, float>> TapsByBeer { get; set; } = new();
            public Dictionary<int, float> SumByBeer { get; set; } = new();
        }

        private async Task<List<int>> GetKesaIdsAsync(List<int> ids)
        {
            var rows = await _context.Beers.AsNoTracking()
                .Where(b => ids.Contains(b.Id))
                .Select(b => new { b.Id, b.TipMerenja })
                .ToListAsync();

            return rows
                .Where(b => string.Equals(b.TipMerenja?.Trim(), "kesa", StringComparison.OrdinalIgnoreCase))
                .Select(b => b.Id)
                .ToList();
        }

        private async Task<Prev> LoadPrevAsync(DateOnly datum, List<int> beerIds)
        {
            var prev = new Prev();

            var prevId = await _context.DailyReports.AsNoTracking()
                .Where(r => r.Datum < datum)
                .OrderByDescending(r => r.Datum)
                .Select(r => (int?)r.IdNaloga)
                .FirstOrDefaultAsync();

            if (prevId == null || beerIds.Count == 0) return prev;

            var taps = await _context.DailyBeerStateTaps.AsNoTracking()
                .Where(t => t.IdNaloga == prevId && beerIds.Contains(t.IdPiva))
                .ToListAsync();

            prev.TapsByBeer = taps
                .GroupBy(t => t.IdPiva)
                .ToDictionary(g => g.Key, g => g.ToDictionary(t => t.Tocilica, t => t.Izmereno));

            var sums = await _context.DailyBeerStates.AsNoTracking()
                .Where(s => s.IdNaloga == prevId && beerIds.Contains(s.IdPiva))
                .Select(s => new { s.IdPiva, s.Izmereno })
                .ToListAsync();

            prev.SumByBeer = sums
                .GroupBy(s => s.IdPiva)
                .ToDictionary(g => g.Key, g => g.First().Izmereno);

            return prev;
        }

        private async Task<Dictionary<(int, int), float>> LoadCleaningAsync(int idNaloga, List<int> beerIds)
        {
            if (beerIds.Count == 0) return new();

            var rows = await _context.DailyCleaningSnapshots.AsNoTracking()
                .Where(x => x.IdNaloga == idNaloga && beerIds.Contains(x.IdPiva))
                .ToListAsync();

            return rows
                .GroupBy(x => (x.IdPiva, x.Tocilica))
                .ToDictionary(g => g.Key, g => g.OrderByDescending(z => z.Id).First().BrojacStartAfterCleaning);
        }

        // Prioritet: ciscenje -> juce (tocilica) -> (samo tocilica 1) stari zbir -> nepoznato
        private static float? ResolveStart(int t, int beerId, Dictionary<(int, int), float> cleaning, Prev prev)
        {
            if (cleaning.TryGetValue((beerId, t), out var c)) return c;

            prev.TapsByBeer.TryGetValue(beerId, out var pt);
            if (pt != null && pt.TryGetValue(t, out var p)) return p;

            if (t == 1 && (pt == null || pt.Count == 0) && prev.SumByBeer.TryGetValue(beerId, out var sum))
                return sum;

            return null;
        }

        public async Task<Dictionary<int, TapBaselineResult>> GetForReportAsync(
            int idNaloga, DateOnly datum, IEnumerable<DailyBeerState> states)
        {
            var result = new Dictionary<int, TapBaselineResult>();
            var stateList = states.ToList();
            var kesaIds = await GetKesaIdsAsync(stateList.Select(s => s.IdPiva).Distinct().ToList());
            if (kesaIds.Count == 0) return result;

            var todayTaps = await _context.DailyBeerStateTaps.AsNoTracking()
                .Where(t => t.IdNaloga == idNaloga && kesaIds.Contains(t.IdPiva))
                .ToListAsync();

            var prev = await LoadPrevAsync(datum, kesaIds);
            var cleaning = await LoadCleaningAsync(idNaloga, kesaIds);

            foreach (var s in stateList.Where(s => kesaIds.Contains(s.IdPiva)))
            {
                var today = todayTaps
                    .Where(t => t.IdPiva == s.IdPiva)
                    .ToDictionary(t => t.Tocilica, t => t.Izmereno);

                prev.TapsByBeer.TryGetValue(s.IdPiva, out var pt);
                var prevHasTaps = pt != null && pt.Count > 0;

                // nema tocilica ni danas ni juce -> klasicna logika
                if (today.Count == 0 && !prevHasTaps) continue;

                // dan nakon smanjenja (2 -> 1): danas samo jedna vrednost
                if (today.Count == 0) today[1] = s.Izmereno;

                var res = new TapBaselineResult();
                foreach (var t in today.Keys.OrderBy(k => k))
                {
                    var end = today[t];
                    var start = ResolveStart(t, s.IdPiva, cleaning, prev);
                    res.StartSum += start ?? end;   // nepoznat pocetak -> nema potrosnje za tu tocilicu
                    res.Taps.Add(new TapDto { Tocilica = t, Start = start, End = end });
                }
                result[s.IdPiva] = res;
            }

            return result;
        }

        public async Task<Dictionary<int, List<TapDto>>> GetForEntryAsync(
            int idNaloga, DateOnly datum, Dictionary<int, int> brojTocilicaByBeer)
        {
            var result = new Dictionary<int, List<TapDto>>();
            var kesaIds = await GetKesaIdsAsync(brojTocilicaByBeer.Keys.ToList());
            if (kesaIds.Count == 0) return result;

            var prev = await LoadPrevAsync(datum, kesaIds);
            var cleaning = await LoadCleaningAsync(idNaloga, kesaIds);

            foreach (var id in kesaIds)
            {
                var n = brojTocilicaByBeer[id];
                prev.TapsByBeer.TryGetValue(id, out var pt);

                if (n <= 1 && (pt == null || pt.Count == 0)) continue;

                result[id] = Enumerable.Range(1, Math.Max(n, 1))
                    .Select(t => new TapDto { Tocilica = t, Start = ResolveStart(t, id, cleaning, prev) })
                    .ToList();
            }

            return result;
        }
    }
}
