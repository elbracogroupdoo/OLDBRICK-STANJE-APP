using Microsoft.EntityFrameworkCore;
using OLDBRICK_STANJE_ARTIKALA_APP.Data;
using OLDBRICK_STANJE_ARTIKALA_APP.DTOs.Analytics;
using OLDBRICK_STANJE_ARTIKALA_APP.Entities;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Services.Analytics
{
    /// <summary>
    /// Statistika po periodima i popisima. Dnevna potrosnja po pivu nije sacuvana u bazi, pa se ovde racuna
    /// iz stanja ZA CEO PERIOD JEDNIM SKUPOM UPITA (baza je udaljena; racunanje dan po dan bilo bi presporo).
    /// Redosled pravila starta je isti kao u ProsutoService.CalculateAndSaveAsync:
    /// snapshot dopune -> prethodni dan (ako je posle popisa) -> popis -> kraj dana; zatim ciscenje, pa tocilice.
    /// Parity testovi (AnalyticsTests) proveravaju da su brojevi isti kao u dnevnom racunu.
    /// </summary>
    public class AnalyticsService : IAnalyticsService
    {
        private readonly AppDbContext _context;

        public AnalyticsService(AppDbContext context)
        {
            _context = context;
        }

        private sealed record ReportRef(int IdNaloga, DateOnly Datum, float Otpis);
        private sealed record ResetRef(InventoryReset Reset, DateOnly Date);

        private static float R(float v) => MathF.Round(v, 2, MidpointRounding.AwayFromZero);
        private static string Norm(string? tip) => (tip ?? "").Trim().ToLowerInvariant();
        private static string Unit(string tip) => tip == "kafa" ? "g" : "L";

        // =========================
        // Dnevna potrosnja po pivu (jezgro)
        // =========================
        public async Task<DailyConsumptionResult> GetDailyConsumptionAsync(DateOnly from, DateOnly to)
        {
            if (from > to) throw new ArgumentException("From datum ne sme biti posle To datuma.");

            var result = new DailyConsumptionResult();

            var allReports = await _context.DailyReports.AsNoTracking()
                .Where(r => r.Datum <= to)
                .OrderBy(r => r.Datum)
                .Select(r => new ReportRef(r.IdNaloga, r.Datum, r.IzmerenoProsuto))
                .ToListAsync();

            var firstIdx = allReports.FindIndex(r => r.Datum >= from);
            if (firstIdx < 0) return result;

            var inRange = allReports.Skip(firstIdx).ToList();
            var prevOfFirst = firstIdx > 0 ? allReports[firstIdx - 1] : null;

            var rangeIds = inRange.Select(r => r.IdNaloga).ToList();
            var stateIds = prevOfFirst != null ? rangeIds.Append(prevOfFirst.IdNaloga).ToList() : rangeIds;

            result.Days = inRange
                .Select((r, i) => new DailyDayInfo(r.Datum, r.IdNaloga, r.Otpis, i > 0 || prevOfFirst != null))
                .ToList();

            var beers = (await _context.Beers.AsNoTracking().ToListAsync())
                .ToDictionary(b => b.Id, b => (Naziv: b.NazivPiva, Tip: Norm(b.TipMerenja)));

            var statesRaw = await _context.DailyBeerStates.AsNoTracking()
                .Where(s => stateIds.Contains(s.IdNaloga))
                .ToListAsync();

            var stateBy = statesRaw
                .GroupBy(s => (s.IdNaloga, s.IdPiva))
                .ToDictionary(g => g.Key, g => g.OrderByDescending(x => x.IdStanja).First());

            var statesByReport = statesRaw
                .GroupBy(s => s.IdNaloga)
                .ToDictionary(g => g.Key, g => g.OrderBy(x => x.IdStanja).ToList());

            var snapBy = (await _context.DailyRestockSnapshots.AsNoTracking()
                    .Where(x => rangeIds.Contains(x.IdNaloga))
                    .ToListAsync())
                .GroupBy(x => (x.IdNaloga, x.IdPiva))
                .ToDictionary(g => g.Key, g => g
                    .OrderByDescending(z => z.UpdatedAt).ThenByDescending(z => z.CreatedAt).First());

            var cleaningRows = await _context.DailyCleaningSnapshots.AsNoTracking()
                .Where(x => rangeIds.Contains(x.IdNaloga))
                .ToListAsync();

            var cleanClassic = cleaningRows
                .GroupBy(x => (x.IdNaloga, x.IdPiva))
                .ToDictionary(g => g.Key, g => g.OrderByDescending(z => z.Id).First().BrojacStartAfterCleaning);

            var cleanTap = cleaningRows
                .GroupBy(x => (x.IdNaloga, x.IdPiva, x.Tocilica))
                .ToDictionary(g => g.Key, g => g.OrderByDescending(z => z.Id).First().BrojacStartAfterCleaning);

            var tapsBy = (await _context.DailyBeerStateTaps.AsNoTracking()
                    .Where(t => stateIds.Contains(t.IdNaloga))
                    .ToListAsync())
                .GroupBy(t => (t.IdNaloga, t.IdPiva))
                .ToDictionary(g => g.Key, g => g
                    .GroupBy(t => t.Tocilica)
                    .ToDictionary(x => x.Key, x => x.OrderByDescending(t => t.Id).First().Izmereno));

            var resets = (await _context.InventoryResets.AsNoTracking()
                    .OrderBy(r => r.DatumPopisa).ThenBy(r => r.Id)
                    .ToListAsync())
                .Select(r => new ResetRef(r, DateOnly.FromDateTime(r.DatumPopisa.Date)))
                .ToList();

            // Poslednji popis PRE svakog dana (isto kao CalculateAndSaveAsync)
            var lastResetByReport = new Dictionary<int, ResetRef?>();
            foreach (var rep in inRange)
                lastResetByReport[rep.IdNaloga] = resets.LastOrDefault(x => x.Date < rep.Datum);

            var neededResetIds = lastResetByReport.Values
                .Where(x => x != null).Select(x => x!.Reset.Id).Distinct().ToList();

            var resetItemBy = neededResetIds.Count == 0
                ? new Dictionary<(long, int), InventoryResetItem>()
                : (await _context.InventoryResetItems.AsNoTracking()
                        .Where(i => neededResetIds.Contains(i.InventoryResetId))
                        .ToListAsync())
                    .GroupBy(i => (i.InventoryResetId, i.IdPiva))
                    .ToDictionary(g => g.Key, g => g.OrderByDescending(i => i.Id).First());

            for (var i = 0; i < inRange.Count; i++)
            {
                var rep = inRange[i];
                var prev = i == 0 ? prevOfFirst : inRange[i - 1];
                var lastReset = lastResetByReport[rep.IdNaloga];

                // prethodni nalog vazi kao start samo ako je POSLE popisa (ili nema popisa)
                var prevUsable = prev != null && (lastReset == null || prev.Datum > lastReset.Date);

                if (!statesByReport.TryGetValue(rep.IdNaloga, out var todayStates)) continue;

                foreach (var s in todayStates)
                {
                    if (!beers.TryGetValue(s.IdPiva, out var beer)) continue;
                    var tip = beer.Tip;
                    if (tip != "bure" && tip != "kafa" && tip != "kesa") continue;

                    float startVaga, startPos;

                    if (snapBy.TryGetValue((rep.IdNaloga, s.IdPiva), out var snap))
                    {
                        startVaga = snap.IzmerenoSnapshot;
                        startPos = snap.PosSnapshot;
                    }
                    else
                    {
                        DailyBeerState? prevState = null;
                        if (prevUsable) stateBy.TryGetValue((prev!.IdNaloga, s.IdPiva), out prevState);

                        InventoryResetItem? resetItem = null;
                        if (lastReset != null)
                            resetItemBy.TryGetValue((lastReset.Reset.Id, s.IdPiva), out resetItem);

                        if (prevState != null)
                        {
                            startVaga = prevState.Izmereno;
                            startPos = prevState.StanjeUProgramu;
                        }
                        else if (resetItem != null)
                        {
                            startVaga = resetItem.IzmerenoSnapshot;
                            startPos = resetItem.PosSnapshot;
                        }
                        else
                        {
                            startVaga = s.Izmereno;
                            startPos = s.StanjeUProgramu;
                        }
                    }

                    if (cleanClassic.TryGetValue((rep.IdNaloga, s.IdPiva), out var cleaningStart))
                        startVaga = cleaningStart;

                    if (tip == "kesa")
                    {
                        var tapStart = ResolveTapStart(rep.IdNaloga, prev, s, tapsBy, cleanTap, stateBy);
                        if (tapStart != null) startVaga = tapStart.Value;
                    }

                    var endVaga = s.Izmereno;
                    var endPos = s.StanjeUProgramu;

                    var vaga = tip == "kesa" ? endVaga - startVaga : startVaga - endVaga;
                    var pos = startPos - endPos;

                    result.Rows.Add(new DailyBeerRow(rep.Datum, rep.IdNaloga, s.IdPiva, beer.Naziv, tip, vaga, pos, endVaga, endPos));
                }
            }

            return result;
        }

        // Isto kao TapBaselineService.GetForReportAsync: start vage kese po tocilicama
        private static float? ResolveTapStart(
            int idNaloga,
            ReportRef? prev,
            DailyBeerState s,
            Dictionary<(int, int), Dictionary<int, float>> tapsBy,
            Dictionary<(int, int, int), float> cleanTap,
            Dictionary<(int, int), DailyBeerState> stateBy)
        {
            tapsBy.TryGetValue((idNaloga, s.IdPiva), out var todayTaps);

            Dictionary<int, float>? prevTaps = null;
            if (prev != null) tapsBy.TryGetValue((prev.IdNaloga, s.IdPiva), out prevTaps);
            var prevHasTaps = prevTaps is { Count: > 0 };

            var today = todayTaps != null ? new Dictionary<int, float>(todayTaps) : new Dictionary<int, float>();

            // nema tocilica ni danas ni juce -> klasicna logika
            if (today.Count == 0 && !prevHasTaps) return null;

            // dan nakon smanjenja (2 -> 1): danas samo jedna vrednost
            if (today.Count == 0) today[1] = s.Izmereno;

            float sum = 0;
            foreach (var t in today.Keys.OrderBy(k => k))
            {
                var end = today[t];
                float? start = null;

                if (cleanTap.TryGetValue((idNaloga, s.IdPiva, t), out var c)) start = c;
                else if (prevTaps != null && prevTaps.TryGetValue(t, out var p)) start = p;
                else if (t == 1 && !prevHasTaps && prev != null &&
                         stateBy.TryGetValue((prev.IdNaloga, s.IdPiva), out var ps)) start = ps.Izmereno;

                sum += start ?? end;   // nepoznat pocetak -> nema potrosnje za tu tocilicu
            }

            return sum;
        }

        // =========================
        // Periodi po popisima
        // =========================
        public async Task<List<InventoryPeriodDto>> GetInventoryPeriodsAsync()
        {
            var dates = await _context.DailyReports.AsNoTracking()
                .OrderBy(r => r.Datum).Select(r => r.Datum).ToListAsync();

            var periods = new List<InventoryPeriodDto>();
            if (dates.Count == 0) return periods;

            var resetDates = (await _context.InventoryResets.AsNoTracking()
                    .Select(r => r.DatumPopisa).ToListAsync())
                .Select(d => DateOnly.FromDateTime(d.Date))
                .Distinct().OrderBy(d => d).ToList();

            var start = dates[0];
            var last = dates[^1];

            void Add(DateOnly from, DateOnly to, DateOnly? popis, bool current)
            {
                if (from > to) return;
                var count = dates.Count(d => d >= from && d <= to);
                if (count == 0) return;
                periods.Add(new InventoryPeriodDto
                {
                    From = from, To = to, PopisDatum = popis, IsCurrent = current, ReportCount = count
                });
            }

            foreach (var d in resetDates)
            {
                Add(start, d, d, false);
                start = d.AddDays(1);
            }
            Add(start, last, null, true);

            for (var i = 0; i < periods.Count; i++) periods[i].Index = i + 1;
            return periods;
        }

        // =========================
        // Rang lista piva
        // =========================
        public async Task<BeerConsumptionResponseDto> GetBeersAsync(DateOnly from, DateOnly to)
        {
            var daily = await GetDailyConsumptionAsync(from, to);

            var items = daily.Rows
                .GroupBy(r => r.IdPiva)
                .Select(g => new BeerConsumptionDto
                {
                    IdPiva = g.Key,
                    NazivPiva = g.First().Naziv,
                    TipMerenja = g.First().Tip,
                    Jedinica = Unit(g.First().Tip),
                    VagaPotrosnja = R(g.Sum(x => x.Vaga)),
                    PosPotrosnja = R(g.Sum(x => x.Pos)),
                    Odstupanje = R(g.Sum(x => x.Odstupanje)),
                    Dana = g.Count()
                })
                .ToList();

            return new BeerConsumptionResponseDto
            {
                From = from,
                To = to,
                Beers = items.Where(i => i.TipMerenja != "kafa").OrderByDescending(i => i.VagaPotrosnja).ToList(),
                Kafa = items.Where(i => i.TipMerenja == "kafa").OrderByDescending(i => i.VagaPotrosnja).ToList()
            };
        }

        // =========================
        // Kartice + poredjenje
        // =========================
        private async Task<PeriodTotalsDto> BuildTotalsAsync(DateOnly from, DateOnly to)
        {
            var daily = await GetDailyConsumptionAsync(from, to);
            var beers = daily.Rows.Where(r => !r.IsKafa).ToList();
            var kafa = daily.Rows.Where(r => r.IsKafa).ToList();

            return new PeriodTotalsDto
            {
                From = from,
                To = to,
                Dana = daily.Days.Count,
                VagaPotrosnja = R(beers.Sum(r => r.Vaga)),
                PosPotrosnja = R(beers.Sum(r => r.Pos)),
                Odstupanje = R(beers.Sum(r => r.Odstupanje)),
                Otpis = R(daily.Days.Sum(d => d.Otpis)),
                KafaVaga = R(kafa.Sum(r => r.Vaga)),
                KafaPos = R(kafa.Sum(r => r.Pos)),
                KafaOdstupanje = R(kafa.Sum(r => r.Odstupanje))
            };
        }

        // Procenat promene PROSECNE DNEVNE vrednosti (periodi mogu imati razlicit broj dana,
        // npr. period izmedju popisa naspram prethodnog). Bez podataka za poredjenje -> null.
        private static float? Pct(float current, int currentDays, float previous, int previousDays)
        {
            if (currentDays == 0 || previousDays == 0) return null;

            var cur = current / currentDays;
            var prev = previous / previousDays;
            return prev == 0 ? null : R((cur - prev) / MathF.Abs(prev) * 100f);
        }

        public async Task<AnalyticsSummaryDto> GetSummaryAsync(
            DateOnly from, DateOnly to, DateOnly? compareFrom, DateOnly? compareTo)
        {
            if (from > to) throw new ArgumentException("From datum ne sme biti posle To datuma.");

            DateOnly prevFrom, prevTo;
            if (compareFrom != null && compareTo != null)
            {
                if (compareFrom > compareTo) throw new ArgumentException("Period za poredjenje nije validan.");
                prevFrom = compareFrom.Value;
                prevTo = compareTo.Value;
            }
            else
            {
                // isti broj dana neposredno pre izabranog perioda
                var length = to.DayNumber - from.DayNumber + 1;
                prevTo = from.AddDays(-1);
                prevFrom = prevTo.AddDays(-(length - 1));
            }

            var current = await BuildTotalsAsync(from, to);
            var previous = await BuildTotalsAsync(prevFrom, prevTo);

            return new AnalyticsSummaryDto
            {
                Current = current,
                Previous = previous,
                Promena = new PeriodChangeDto
                {
                    VagaPct = Pct(current.VagaPotrosnja, current.Dana, previous.VagaPotrosnja, previous.Dana),
                    PosPct = Pct(current.PosPotrosnja, current.Dana, previous.PosPotrosnja, previous.Dana),
                    OdstupanjePct = Pct(current.Odstupanje, current.Dana, previous.Odstupanje, previous.Dana),
                    OtpisPct = Pct(current.Otpis, current.Dana, previous.Otpis, previous.Dana)
                }
            };
        }

        // =========================
        // Trend
        // =========================
        public async Task<TrendResponseDto> GetTrendAsync(DateOnly from, DateOnly to, string? bucket)
        {
            var b = (bucket ?? "day").Trim().ToLowerInvariant();
            if (b != "day" && b != "week" && b != "month")
                throw new ArgumentException("Bucket mora biti day, week ili month.");

            var daily = await GetDailyConsumptionAsync(from, to);

            DateOnly Key(DateOnly d) => b switch
            {
                "week" => d.AddDays(-(((int)d.DayOfWeek + 6) % 7)),   // ponedeljak
                "month" => new DateOnly(d.Year, d.Month, 1),
                _ => d
            };

            string Label(DateOnly k) => b == "month" ? $"{k.Year:D4}-{k.Month:D2}" : $"{k.Year:D4}-{k.Month:D2}-{k.Day:D2}";

            var points = daily.Days
                .GroupBy(d => Key(d.Datum))
                .OrderBy(g => g.Key)
                .Select(g =>
                {
                    var dayIds = g.Select(d => d.IdNaloga).ToHashSet();
                    var rows = daily.Rows.Where(r => dayIds.Contains(r.IdNaloga)).ToList();
                    var beers = rows.Where(r => !r.IsKafa).ToList();
                    var kafa = rows.Where(r => r.IsKafa).ToList();

                    return new TrendPointDto
                    {
                        Od = g.Key,
                        Label = Label(g.Key),
                        Dana = g.Count(),
                        Vaga = R(beers.Sum(r => r.Vaga)),
                        Pos = R(beers.Sum(r => r.Pos)),
                        Odstupanje = R(beers.Sum(r => r.Odstupanje)),
                        Otpis = R(g.Sum(d => d.Otpis)),
                        KafaVaga = R(kafa.Sum(r => r.Vaga)),
                        KafaPos = R(kafa.Sum(r => r.Pos))
                    };
                })
                .ToList();

            return new TrendResponseDto { From = from, To = to, Bucket = b, Points = points };
        }

        // =========================
        // Razlika na popisu
        // =========================
        public async Task<List<InventoryDifferenceDto>> GetInventoryDifferencesAsync(DateOnly datumPopisa)
        {
            var reset = (await _context.InventoryResets.AsNoTracking().ToListAsync())
                .Where(r => DateOnly.FromDateTime(r.DatumPopisa.Date) == datumPopisa)
                .OrderByDescending(r => r.Id)
                .FirstOrDefault();

            if (reset == null) throw new ArgumentException("Popis za taj datum ne postoji.");

            var items = await _context.InventoryResetItems.AsNoTracking()
                .Where(i => i.InventoryResetId == reset.Id)
                .ToListAsync();

            var idNaloga = await _context.DailyReports.AsNoTracking()
                .Where(r => r.Datum == datumPopisa)
                .Select(r => (int?)r.IdNaloga)
                .FirstOrDefaultAsync();

            var stateByBeer = idNaloga == null
                ? new Dictionary<int, DailyBeerState>()
                : (await _context.DailyBeerStates.AsNoTracking()
                        .Where(s => s.IdNaloga == idNaloga)
                        .ToListAsync())
                    .GroupBy(s => s.IdPiva)
                    .ToDictionary(g => g.Key, g => g.First());

            var beers = (await _context.Beers.AsNoTracking().ToListAsync())
                .ToDictionary(b => b.Id, b => (Naziv: b.NazivPiva, Tip: Norm(b.TipMerenja)));

            return items
                .GroupBy(i => i.IdPiva)
                .Select(g => g.OrderByDescending(i => i.Id).First())
                .Select(i =>
                {
                    stateByBeer.TryGetValue(i.IdPiva, out var st);
                    beers.TryGetValue(i.IdPiva, out var beer);
                    var tip = beer.Tip ?? "";

                    return new InventoryDifferenceDto
                    {
                        IdPiva = i.IdPiva,
                        NazivPiva = beer.Naziv ?? i.NazivPiva,
                        TipMerenja = tip,
                        Jedinica = Unit(tip),
                        Izmereno = st == null ? null : R(st.Izmereno),
                        StanjeUProgramu = st == null ? null : R(st.StanjeUProgramu),
                        PosSnapshot = R(i.PosSnapshot),
                        Razlika = st == null ? null : R(i.PosSnapshot - st.StanjeUProgramu)
                    };
                })
                .OrderBy(d => d.NazivPiva)
                .ToList();
        }

        // =========================
        // Sumnjivi dani (task 019)
        // =========================
        // Pragovi su ISTI kao upozorenja pri unosu u frontendu (src/utils/counterCheck.js i dayCheck.js).
        // Ako se menjaju, menjati na oba mesta. "Juce" ovde je start iz dnevnog racuna (dopuna, popis,
        // Pranje vec uracunati), isto kao prevMap u formi.
        public const float JumpMinLiters = 10f;          // 015
        public const float JumpMinShare = 0.4f;          // 015
        public const int InventoryLikeMinBeers = 3;      // 017
        public const float InventoryEqualTol = 0.05f;    // 017
        public const float InventoryMinLiters = 1f;      // 017
        public const float UnusualMinLiters = 20f;       // neobicno odstupanje (PROD 2026: ostali dani ispod 20 L)

        private static string N(float v) =>
            v.ToString("0.00", System.Globalization.CultureInfo.InvariantCulture).Replace('.', ',');

        private static string Signed(float v) => (v > 0 ? "+" : "") + N(v);

        private static string DateText(DateOnly d) => $"{d.Day:D2}.{d.Month:D2}.";

        public async Task<List<SuspiciousDayDto>> GetSuspiciousDaysAsync(DateOnly from, DateOnly to)
        {
            var daily = await GetDailyConsumptionAsync(from, to);
            return BuildSuspiciousDays(daily).OrderByDescending(x => x.Datum).ToList();
        }

        private static List<SuspiciousDayDto> BuildSuspiciousDays(DailyConsumptionResult daily)
        {
            var list = new List<SuspiciousDayDto>();

            var rowsByReport = daily.Rows.GroupBy(r => r.IdNaloga).ToDictionary(g => g.Key, g => g.ToList());

            for (var i = 0; i < daily.Days.Count; i++)
            {
                var day = daily.Days[i];
                if (!day.HasPrev) continue;
                if (!rowsByReport.TryGetValue(day.IdNaloga, out var rows) || rows.Count == 0) continue;

                var beerRows = rows.Where(r => !r.IsKafa).ToList();
                var odstupanje = R(beerRows.Sum(r => r.Odstupanje));
                var dayItems = new List<SuspiciousDayDto>();

                SuspiciousDayDto Item(string vrsta, string naslov, string opis, IEnumerable<string> piva) => new()
                {
                    Datum = day.Datum,
                    IdNaloga = day.IdNaloga,
                    Vrsta = vrsta,
                    Naslov = naslov,
                    Opis = opis,
                    Piva = piva.ToList(),
                    Odstupanje = odstupanje
                };

                // 016: nista se nije pomerilo od juce
                if (rows.All(r => MathF.Abs(r.Vaga) < 0.005f && MathF.Abs(r.Pos) < 0.005f))
                {
                    var next = i + 1 < daily.Days.Count ? daily.Days[i + 1].Datum : (DateOnly?)null;
                    var kuda = next != null ? $"na {DateText(next.Value)}" : "na sledeći dan";
                    dayItems.Add(Item("bez-promene", "Dan bez promene",
                        $"Nijedno pivo se nije promenilo od prethodnog dana. Verovatno dan nije unet, pa je potrošnja prebačena {kuda}.",
                        Array.Empty<string>()));
                }

                // 013: brojac kese manji nego juce
                var pao = beerRows.Where(r => r.Tip == "kesa" && r.Vaga < -0.01f).ToList();
                if (pao.Count > 0)
                {
                    dayItems.Add(Item("brojac-pao", "Brojač manji nego juče",
                        string.Join(" ", pao.Select(r =>
                            $"{r.Naziv}: brojač pao za {N(-r.Vaga)} L (reset ili zamena bez „Pranja“).")) +
                        " Potrošnja tog dana je negativna.",
                        pao.Select(r => r.Naziv)));
                }

                // 015: brojac skocio, POS nije
                var skok = beerRows
                    .Where(r => r.Tip == "kesa" && r.Vaga > 0)
                    .Where(r => r.Vaga - r.Pos >= JumpMinLiters && r.Vaga - r.Pos >= r.Vaga * JumpMinShare)
                    .ToList();
                if (skok.Count > 0)
                {
                    dayItems.Add(Item("pranje", "Verovatno pranje bez „Pranja“",
                        string.Join(" ", skok.Select(r =>
                            $"{r.Naziv}: brojač +{N(r.Vaga)} L, a POS prodato {N(r.Pos)} L.")) +
                        $" Voda od pranja je upisana kao manjak ({N(skok.Sum(r => r.Vaga - r.Pos))} L).",
                        skok.Select(r => r.Naziv)));
                }

                // 017: POS poravnat sa vagom kod vise bureta (neevidentiran popis)
                var poravnato = beerRows
                    .Where(r => r.Tip == "bure")
                    .Where(r => r.EndVaga >= InventoryMinLiters || r.EndPos >= InventoryMinLiters)
                    .Where(r => MathF.Abs(r.EndVaga - r.EndPos) <= InventoryEqualTol)
                    .Where(r => MathF.Abs((r.EndVaga + r.Vaga) - (r.EndPos + r.Pos)) > InventoryEqualTol)
                    .ToList();
                if (poravnato.Count >= InventoryLikeMinBeers)
                {
                    dayItems.Add(Item("popis", "Liči na popis koji nije evidentiran",
                        $"Kod {poravnato.Count} bureta je PROGRAM isti kao VAGA, a prethodnog dana nije bio. " +
                        "Ispravka programa je upisana kao potrošnja tog dana.",
                        poravnato.Select(r => r.Naziv)));
                }

                // Neobicno veliko odstupanje koje nijedno pravilo ne objasnjava
                if (dayItems.Count == 0 && MathF.Abs(odstupanje) >= UnusualMinLiters)
                {
                    var top = beerRows
                        .Where(r => MathF.Abs(r.Odstupanje) >= 5f)
                        .OrderByDescending(r => MathF.Abs(r.Odstupanje))
                        .ToList();
                    var detalj = top.Count > 0
                        ? " Najveće: " + string.Join(", ", top.Select(r => $"{r.Naziv} {Signed(R(r.Odstupanje))} L")) + "."
                        : "";
                    dayItems.Add(Item("odstupanje", "Neobično veliko odstupanje",
                        $"Odstupanje za pivo tog dana je {Signed(odstupanje)} L.{detalj} Proveriti unos.",
                        top.Select(r => r.Naziv)));
                }

                list.AddRange(dayItems);
            }

            return list;
        }

        // =========================
        // Task 020: dani u nedelji, dopune, zaliha
        // =========================

        // Dani koji ne ulaze u proseke: sumnjivi dani (019), dan posle "bez promene" (nosi potrosnju
        // za dva dana) i prvi nalog u bazi (nema od cega da racuna).
        private static HashSet<int> ExcludedDays(DailyConsumptionResult daily)
        {
            var excluded = new HashSet<int>(daily.Days.Where(d => !d.HasPrev).Select(d => d.IdNaloga));
            var suspicious = BuildSuspiciousDays(daily);

            foreach (var s in suspicious)
            {
                excluded.Add(s.IdNaloga);
                if (s.Vrsta != "bez-promene") continue;

                var idx = daily.Days.FindIndex(d => d.IdNaloga == s.IdNaloga);
                if (idx >= 0 && idx + 1 < daily.Days.Count) excluded.Add(daily.Days[idx + 1].IdNaloga);
            }
            return excluded;
        }

        private static readonly string[] WeekdayNames =
            { "Ponedeljak", "Utorak", "Sreda", "Četvrtak", "Petak", "Subota", "Nedelja" };

        public async Task<WeekdaysResponseDto> GetWeekdaysAsync(DateOnly from, DateOnly to)
        {
            var daily = await GetDailyConsumptionAsync(from, to);
            var excluded = ExcludedDays(daily);

            var valid = daily.Days.Where(d => !excluded.Contains(d.IdNaloga)).ToList();
            var rowsByReport = daily.Rows.Where(r => !r.IsKafa)
                .GroupBy(r => r.IdNaloga).ToDictionary(g => g.Key, g => g.ToList());

            var items = Enumerable.Range(0, 7).Select(i =>
            {
                var days = valid.Where(d => ((int)d.Datum.DayOfWeek + 6) % 7 == i).ToList();
                float vaga = 0, pos = 0;
                foreach (var d in days)
                {
                    if (!rowsByReport.TryGetValue(d.IdNaloga, out var rows)) continue;
                    vaga += rows.Sum(r => r.Vaga);
                    pos += rows.Sum(r => r.Pos);
                }

                return new WeekdayDto
                {
                    Dan = i + 1,
                    Naziv = WeekdayNames[i],
                    Dana = days.Count,
                    ProsekVaga = days.Count == 0 ? null : R(vaga / days.Count),
                    ProsekPos = days.Count == 0 ? null : R(pos / days.Count)
                };
            }).ToList();

            return new WeekdaysResponseDto
            {
                From = from,
                To = to,
                Iskljuceno = daily.Days.Count(d => excluded.Contains(d.IdNaloga) && d.HasPrev),
                Days = items
            };
        }

        public async Task<RestocksResponseDto> GetRestocksAsync(DateOnly from, DateOnly to)
        {
            if (from > to) throw new ArgumentException("From datum ne sme biti posle To datuma.");

            var rows = await _context.Restocks.AsNoTracking()
                .Join(_context.DailyReports.AsNoTracking(), r => r.IdNaloga, d => d.IdNaloga,
                    (r, d) => new { r.IdPiva, r.Quantity, d.Datum })
                .Where(x => x.Datum >= from && x.Datum <= to)
                .ToListAsync();

            var beers = (await _context.Beers.AsNoTracking().ToListAsync())
                .ToDictionary(b => b.Id, b => (Naziv: b.NazivPiva, Tip: Norm(b.TipMerenja)));

            var items = rows
                .Where(x => beers.ContainsKey(x.IdPiva))
                .GroupBy(x => x.IdPiva)
                .Select(g =>
                {
                    var beer = beers[g.Key];
                    var dates = g.Select(x => x.Datum).Distinct().OrderBy(d => d).ToList();
                    float? interval = dates.Count < 2
                        ? null
                        : R((float)(dates[^1].DayNumber - dates[0].DayNumber) / (dates.Count - 1));

                    return new RestockSummaryDto
                    {
                        IdPiva = g.Key,
                        NazivPiva = beer.Naziv,
                        TipMerenja = beer.Tip,
                        Jedinica = Unit(beer.Tip),
                        BrojDopuna = g.Count(),
                        Ukupno = R(g.Sum(x => x.Quantity)),
                        Prosek = R(g.Average(x => x.Quantity)),
                        Poslednja = dates[^1],
                        ProsekDanaIzmedju = interval
                    };
                })
                .OrderBy(x => x.TipMerenja == "kafa").ThenByDescending(x => x.BrojDopuna).ThenBy(x => x.NazivPiva)
                .ToList();

            return new RestocksResponseDto { From = from, To = to, Items = items };
        }

        public const int StockWindowDays = 30;

        // Zaliha: stanje iz poslednjeg naloga / prosecna dnevna potrosnja u poslednjih 30 dana (bez
        // sumnjivih dana). Bure i kafa: vaga. Kesa: brojac nije kolicina u kesi, pa stanje = PROGRAM
        // (POS) i potrosnja = POS prodato.
        public async Task<StockResponseDto> GetStockAsync()
        {
            var last = await _context.DailyReports.AsNoTracking()
                .OrderByDescending(r => r.Datum)
                .Select(r => new { r.IdNaloga, r.Datum })
                .FirstOrDefaultAsync();

            var res = new StockResponseDto();
            if (last == null) return res;

            var from = last.Datum.AddDays(-(StockWindowDays - 1));
            var daily = await GetDailyConsumptionAsync(from, last.Datum);
            var excluded = ExcludedDays(daily);

            var beers = await _context.Beers.AsNoTracking().Where(b => b.IsActive).ToListAsync();
            var states = (await _context.DailyBeerStates.AsNoTracking()
                    .Where(s => s.IdNaloga == last.IdNaloga).ToListAsync())
                .GroupBy(s => s.IdPiva)
                .ToDictionary(g => g.Key, g => g.OrderByDescending(x => x.IdStanja).First());

            var validRows = daily.Rows.Where(r => !excluded.Contains(r.IdNaloga))
                .GroupBy(r => r.IdPiva).ToDictionary(g => g.Key, g => g.ToList());

            foreach (var b in beers)
            {
                var tip = Norm(b.TipMerenja);
                if (tip != "bure" && tip != "kesa" && tip != "kafa") continue;
                if (!states.TryGetValue(b.Id, out var st)) continue;

                var stanje = tip == "kesa" ? st.StanjeUProgramu : st.Izmereno;
                validRows.TryGetValue(b.Id, out var rows);
                var dana = rows?.Count ?? 0;
                var potrosnja = rows?.Sum(r => tip == "kesa" ? r.Pos : r.Vaga) ?? 0;
                float? prosek = dana == 0 ? null : R(potrosnja / dana);
                float? dovoljno = null;
                if (prosek != null && prosek.Value > 0.01f) dovoljno = R(MathF.Max(stanje, 0) / prosek.Value);

                res.Items.Add(new StockItemDto
                {
                    IdPiva = b.Id,
                    NazivPiva = b.NazivPiva,
                    TipMerenja = tip,
                    Jedinica = Unit(tip),
                    Stanje = R(stanje),
                    ProsekDnevno = prosek,
                    DovoljnoZaDana = dovoljno,
                    DanaUProseku = dana
                });
            }

            res.DatumStanja = last.Datum;
            res.From = from;
            res.Iskljuceno = daily.Days.Count(d => excluded.Contains(d.IdNaloga) && d.HasPrev);
            res.Items = res.Items
                .OrderBy(x => x.DovoljnoZaDana == null).ThenBy(x => x.DovoljnoZaDana).ThenBy(x => x.NazivPiva)
                .ToList();
            return res;
        }
    }
}
