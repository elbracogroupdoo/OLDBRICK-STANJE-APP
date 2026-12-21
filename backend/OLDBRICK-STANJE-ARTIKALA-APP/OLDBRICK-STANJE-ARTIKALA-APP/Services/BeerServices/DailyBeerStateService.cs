using Microsoft.EntityFrameworkCore;
using OLDBRICK_STANJE_ARTIKALA_APP.Data;
using OLDBRICK_STANJE_ARTIKALA_APP.DTOs.Beers;
using OLDBRICK_STANJE_ARTIKALA_APP.DTOs.DailyReports;
using OLDBRICK_STANJE_ARTIKALA_APP.Entities;
using OLDBRICK_STANJE_ARTIKALA_APP.Services.DailyReports;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Services.BeerServices
{
    public class DailyBeerStateService : IDailyBeerStateService
    {
        public readonly AppDbContext _context;
        public readonly IProsutoService _prosutoService;
        public readonly IDailyReportService _dailyReportService;
        public readonly IBeerService _beerService;

        public DailyBeerStateService(AppDbContext context, IProsutoService prosutoService,
            IDailyReportService dailyReportService, IBeerService beerService)
        {
            _context = context;
            _prosutoService = prosutoService;
            _dailyReportService = dailyReportService;
            _beerService = beerService;
        }

        public async Task<List<DailyBeerState>> UpsertForReportAsync(
    int idNaloga,
    List<UpsertDailyBeerStateDto> items)
        {
            items ??= new List<UpsertDailyBeerStateDto>();

            var report = await _context.DailyReports
                .FirstOrDefaultAsync(x => x.IdNaloga == idNaloga);

            if (report == null)
                throw new ArgumentException("Dnevni nalog ne postoji.");

            // 1) SVA piva (TAB1)
            var allBeers = await _context.Beers
                .Select(b => new { b.Id, b.NazivPiva, b.BrojTocilica, b.IsActive })
                .ToListAsync();

            // 2) Prethodni nalog (po datumu)
            var prevReport = await _context.DailyReports
                .Where(r => r.Datum < report.Datum)
                .OrderByDescending(r => r.Datum)
                .FirstOrDefaultAsync();

                InventoryReset? prevReset = null;
                Dictionary<int, InventoryResetItem> prevResetMap = new();

            if(prevReport != null)
            {
                var prevDayStartUtc = DateTime.SpecifyKind(prevReport.Datum.ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc);
                var prevNextDayStartUtc = DateTime.SpecifyKind(prevReport.Datum.AddDays(1).ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc);
                 
                 prevReset = await _context.InventoryResets
                .Where(r => r.DatumPopisa >= prevDayStartUtc && r.DatumPopisa < prevNextDayStartUtc)
                .OrderByDescending(r => r.DatumPopisa)
                .ThenByDescending(r => r.Id)
                .FirstOrDefaultAsync();

            if (prevReset != null)
            {
                prevResetMap = await _context.InventoryResetItems
                    .Where(i => i.InventoryResetId == prevReset.Id)
                    .ToDictionaryAsync(i => i.IdPiva);
            }
            }

            // 3) Prev states map (IdPiva -> state)
            Dictionary<int, DailyBeerState> prevMap = new();


            if (prevReport != null)
            {
                prevMap = await _context.DailyBeerStates
                    .Where(s => s.IdNaloga == prevReport.IdNaloga)
                    .ToDictionaryAsync(s => s.IdPiva);
            }

            Dictionary<int, List<DailyBeerStateTap>> prevTaps = new();
            if (prevReport != null)
            {
                prevTaps = (await _context.DailyBeerStateTaps
                    .AsNoTracking()
                    .Where(t => t.IdNaloga == prevReport.IdNaloga)
                    .ToListAsync())
                    .GroupBy(t => t.IdPiva)
                    .ToDictionary(g => g.Key, g => g.ToList());
            }


            // 4) Current states map (IdPiva -> state) za ovaj nalog (sva piva)
            var currentMap = await _context.DailyBeerStates
                .Where(s => s.IdNaloga == idNaloga)
                .ToDictionaryAsync(s => s.IdPiva);

            // 5) Incoming map (BeerId -> dto)
            var incomingMap = items
                .GroupBy(x => x.BeerId)
                .ToDictionary(g => g.Key, g => g.Last()); // ako duplikati, uzmi poslednji

            var result = new List<DailyBeerState>();

            foreach (var beer in allBeers)
            {
                incomingMap.TryGetValue(beer.Id, out var dto);
                prevMap.TryGetValue(beer.Id, out var prev);

                // Validacija samo ako je dto poslat
                if (dto != null)
                {
                    if (dto.BeerId <= 0) throw new ArgumentException("BeerId nije validan.");
                    if (dto.Izmereno.HasValue && dto.Izmereno.Value < 0)
                        throw new ArgumentException("Izmereno ne može biti negativno.");
                    if (dto.StanjeUProgramu.HasValue && dto.StanjeUProgramu.Value < 0)
                        throw new ArgumentException("Stanje u programu ne može biti negativno.");
                }

                prevResetMap.TryGetValue(beer.Id, out var prevResetItem);

                // Pivo bez ikakve istorije (ili neaktivno i nije poslato): ne pravimo prazan red,
                // da prvi pravi unos ne bi bio racunat u odnosu na nule.
                if (dto == null && !currentMap.ContainsKey(beer.Id) &&
                    ((prev == null && prevResetItem == null) || !beer.IsActive))
                    continue;

                var baseIzmereno = prevResetItem?.IzmerenoSnapshot ?? prev?.Izmereno ?? 0f;
                var baseProgram = prevResetItem?.PosSnapshot ?? prev?.StanjeUProgramu ?? 0f;

                float finalIzmereno;
                if (beer.BrojTocilica > 1 && dto?.Tocilice is { Count: > 0 })
                {
                    finalIzmereno = await ApplyTapsAsync(idNaloga, beer.Id, beer.BrojTocilica, dto.Tocilice);
                }
                else if (beer.BrojTocilica > 1 && dto == null && prevTaps.TryGetValue(beer.Id, out var pt) && pt.Count > 0)
                {
                    // pivo nije diranu danas -> prepisi juce (nema potrosnje)
                    finalIzmereno = await ApplyTapsAsync(idNaloga, beer.Id, beer.BrojTocilica,
                        pt.Select(x => new TapValueDto { Tocilica = x.Tocilica, Izmereno = x.Izmereno }).ToList());
                }
                else
                {
                    finalIzmereno = dto?.Izmereno ?? baseIzmereno;
                }

                var finalProgram = dto?.StanjeUProgramu ?? baseProgram;

                if (!currentMap.TryGetValue(beer.Id, out var existing))
                {
                    var state = new DailyBeerState
                    {
                        IdNaloga = idNaloga,
                        IdPiva = beer.Id,
                        NazivPiva = beer.NazivPiva,
                        Izmereno = finalIzmereno,
                        StanjeUProgramu = finalProgram
                    };

                    _context.DailyBeerStates.Add(state);
                    currentMap[beer.Id] = state;
                    result.Add(state);
                }
                else
                {
                    existing.NazivPiva = beer.NazivPiva;
                    existing.Izmereno = finalIzmereno;
                    existing.StanjeUProgramu = finalProgram;
                    result.Add(existing);
                }
            }

            await _context.SaveChangesAsync();
            return result;
        }

        public async Task<DailyBeerState?> AddQuantityAsync(int idNaloga, int idPiva, float kolicina)
        {
            if(idNaloga <= 0) throw new ArgumentException("IdNaloga nije validan.");
            if (idPiva <= 0) throw new ArgumentException("IdPiva nije validan.");
            if (kolicina <= 0) throw new ArgumentException("Kolicina mora biti veca od 0.");

            var state = await _context.DailyBeerStates
                .FirstOrDefaultAsync(x => x.IdNaloga == idNaloga && x.IdPiva == idPiva);

            if (state == null) return null;

            state.Izmereno += kolicina;
            state.StanjeUProgramu += kolicina;

            await _context.SaveChangesAsync();
            return state;
        }

        public async Task<List<DailyBeerState>> AddQuantityBatchAsync(
    int idNaloga,
    List<AddMoreBeerQuantityDto> items)
        {
            if (idNaloga <= 0) throw new ArgumentException("IdNaloga nije validan.");
            if (items == null) items = new List<AddMoreBeerQuantityDto>();

            // 0) Danasnji nalog
            var todayReport = await _context.DailyReports
                .AsNoTracking()
                .FirstOrDefaultAsync(r => r.IdNaloga == idNaloga);

            if (todayReport == null)
                throw new ArgumentException("Dnevni nalog ne postoji.");

            // 1) Prethodni nalog (baza)
            var prevReport = await _context.DailyReports
                .AsNoTracking()
                .Where(r => r.Datum < todayReport.Datum)
                .OrderByDescending(r => r.Datum)
                .FirstOrDefaultAsync();

            if (prevReport == null)
                throw new ArgumentException("Ne postoji prethodni dan za dopunu.");

            var prevIdNaloga = prevReport.IdNaloga;
            var prevDate = prevReport.Datum; // DateOnly

            // 2) Grupisi body stavke -> addByBeerId (sum)
            var addByBeerId = items
                .Where(x => x != null)
                .GroupBy(x => x.IdPiva)
                .ToDictionary(g => g.Key, g => g.Sum(x => x.Kolicina));

            foreach (var kv in addByBeerId)
            {
                if (kv.Key <= 0) throw new ArgumentException("IdPiva nije validan.");
                if (kv.Value < 0) throw new ArgumentException("Kolicina ne sme biti negativna.");
            }

            // 3) UZMI SVA PIVA (da upises snapshot za svako, cak i kad nije u body)
            var allBeerIds = await _context.Beers
                .AsNoTracking()
                .Select(b => b.Id)
                .ToListAsync();

            if (allBeerIds.Count == 0)
                throw new ArgumentException("Nema artikala u tabeli Beers.");

            // 4) Tip merenja za sva piva
            var tipMer = await _context.Beers
                .AsNoTracking()
                .ToDictionaryAsync(b => b.Id, b => b.TipMerenja);

            // 5) Ucitaj juce TAB3 stanja (fallback) za sva piva
            var prevStates = await _context.DailyBeerStates
                .AsNoTracking()
                .Where(s => s.IdNaloga == prevIdNaloga && allBeerIds.Contains(s.IdPiva))
                .ToListAsync();

            var prevStateByBeerId = prevStates
                .GroupBy(s => s.IdPiva)
                .ToDictionary(g => g.Key, g => g.OrderByDescending(x => x.IdStanja).First()); // ako ima duplih, uzmi latest

            // 6) Ucitaj juce popis snapshot-e (ako postoje) preko CreatedAt range-a (UTC)
            var prevDayStartUtc = DateTime.SpecifyKind(prevDate.ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc);
            var prevNextDayStartUtc = DateTime.SpecifyKind(prevDate.AddDays(1).ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc);

            var prevReset = await _context.InventoryResets
                .AsNoTracking()
                .Where(r => r.DatumPopisa >= prevDayStartUtc && r.DatumPopisa < prevNextDayStartUtc)
                .OrderByDescending(r => r.DatumPopisa)
                .ThenByDescending(r => r.Id)
                .FirstOrDefaultAsync();

            List<InventoryResetItem> prevResetItems = new();

            if (prevReset != null)
            {
                prevResetItems = await _context.InventoryResetItems
                    .AsNoTracking()
                    .Where(i => i.InventoryResetId == prevReset.Id && allBeerIds.Contains(i.IdPiva))
                    .ToListAsync();
            }

            var prevResetByBeerId = prevResetItems
                .GroupBy(x => x.IdPiva)
                .ToDictionary(g => g.Key, g => g.OrderByDescending(i => i.Id).First());

            // 7) Postojeci snapshot-i za DANAS (ako ih vec ima) za sva piva
            var existingTodaySnapshots = await _context.DailyRestockSnapshots
                .Where(x => x.IdNaloga == idNaloga && allBeerIds.Contains(x.IdPiva))
                .OrderByDescending(x => x.UpdatedAt)
                .ThenByDescending(x => x.CreatedAt)
                .ToListAsync();

            var todaySnapByBeerId = existingTodaySnapshots
                .GroupBy(x => x.IdPiva)
                .ToDictionary(g => g.Key, g => g.First()); // najnoviji

            

            using var tx = await _context.Database.BeginTransactionAsync();

            var result = new List<DailyBeerState>();
            var nowUtcGlobal = DateTime.UtcNow;

            // 8) KLJUC: iteriramo kroz SVA piva, add je 0 ako nije poslato u body
            foreach (var idPiva in allBeerIds)
            {
                var add = addByBeerId.TryGetValue(idPiva, out var a) ? a : 0f;

                var tip = tipMer[idPiva]?.Trim().ToLowerInvariant();

                // Restock log samo ako je stvarno bilo dopune
                if (add > 0)
                {
                    _context.Restocks.Add(new Restock
                    {
                        IdNaloga = idNaloga,
                        IdPiva = idPiva,
                        Quantity = (float)add
                    });
                }

                // Baza od JUCE (prioritet: popis -> TAB3) -> ako ga nema dodaj sa 0 vrednostima (znaci da je juce bilo 0)
                float baseIzmereno = 0;
                float basePos = 0;
                bool hasBase = false;

                if (prevResetByBeerId.TryGetValue(idPiva, out var reset))
                {
                    baseIzmereno = reset.IzmerenoSnapshot;
                    basePos = reset.PosSnapshot;
                    hasBase = true;
                }
                else if (prevStateByBeerId.TryGetValue(idPiva, out var st))
                {
                    baseIzmereno = st.Izmereno;
                    basePos = st.StanjeUProgramu;
                    hasBase = true;
                }

                // Ako vec postoji snapshot za danas -> update (cak i kad je add=0, samo UpdatedAt pomeri)
                if (todaySnapByBeerId.TryGetValue(idPiva, out var snap))
                {
                    if (add != 0)
                    {
                        snap.AddedQuantity += add;

                        if (tip == "bure" || tip == "kafa")
                        {
                            snap.IzmerenoSnapshot += add;
                            snap.PosSnapshot += add;
                        }
                        else if (tip == "kesa")
                        {
                            snap.PosSnapshot += add;
                        }
                        else
                        {
                            throw new ArgumentException("Nepoznat tip merenja za ovaj artikal.");
                        }
                    }

                    snap.UpdatedAt = DateTime.UtcNow;

                    result.Add(new DailyBeerState
                    {
                        IdNaloga = idNaloga,
                        IdPiva = idPiva,
                        Izmereno = snap.IzmerenoSnapshot,
                        StanjeUProgramu = snap.PosSnapshot
                    });

                    continue;
                }

                // Nema istorije i nema dopune -> ne pravimo snapshot sa nulama
                if (!hasBase && add == 0) continue;

                // Nema snapshot-a za danas -> kreiraj novi (base + add, gde add moze biti 0)
                float newIzmereno = baseIzmereno;
                float newPos = basePos;

                if (tip == "bure" || tip == "kafa")
                {
                    newIzmereno += add;
                    newPos += add;
                }
                else if (tip == "kesa")
                {
                    newPos += add;
                }
                else
                {
                    throw new ArgumentException("Nepoznat tip merenja za ovaj artikal.");
                }

                var newSnap = new DailyRestockSnapshot
                {
                    IdNaloga = idNaloga,
                    IdPiva = idPiva,
                    AddedQuantity = add,               // 0 ako nije poslato u body
                    IzmerenoSnapshot = newIzmereno,
                    PosSnapshot = newPos,
                    SourceDate = prevDate,
                    SourceIdNaloga = prevIdNaloga,
                    CreatedAt = nowUtcGlobal,
                    UpdatedAt = nowUtcGlobal
                };

                _context.DailyRestockSnapshots.Add(newSnap);

                result.Add(new DailyBeerState
                {
                    IdNaloga = idNaloga,
                    IdPiva = idPiva,
                    Izmereno = newIzmereno,
                    StanjeUProgramu = newPos
                });
            }

            await _context.SaveChangesAsync();

            // Ako je stanje za ovaj nalog vec upisano, dopuna menja start -> preracunaj dan,
            // manjak i sve naredne naloge (isto kao kod izmene stanja)
            var hasStates = await _context.DailyBeerStates
                .AnyAsync(s => s.IdNaloga == idNaloga);

            if (hasStates)
            {
                await _dailyReportService.RecalculateProsutoJednogPivaAsync(idNaloga);
                await _prosutoService.CalculateAndSaveAsync(idNaloga);
                await _beerService.SaveDailyBeerShortageAsync(idNaloga);
                await RecalculateChainFromAsync(idNaloga);
            }

            await tx.CommitAsync();

            return result;

        }





        public async Task DeleteReportAsync(int idNaloga)
        {
            if (idNaloga <= 0) throw new ArgumentException("IdNaloga nije validan.");

            var report = await _context.DailyReports
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.IdNaloga == idNaloga);

            if (report == null)
                throw new KeyNotFoundException("Dnevni nalog ne postoji.");

            using var tx = await _context.Database.BeginTransactionAsync();

            try
            {
                // TAB3 - stanja
                var states = await _context.DailyBeerStates
                    .Where(s => s.IdNaloga == idNaloga)
                    .ToListAsync();
                _context.DailyBeerStates.RemoveRange(states);

                // Restocks log
                var restocks = await _context.Restocks
                    .Where(r => r.IdNaloga == idNaloga)
                    .ToListAsync();
                _context.Restocks.RemoveRange(restocks);

                // Daily restock snapshots
                var snaps = await _context.DailyRestockSnapshots
                    .Where(s => s.IdNaloga == idNaloga)
                    .ToListAsync();
                _context.DailyRestockSnapshots.RemoveRange(snaps);

                var shortages = await _context.DailyBeerShortages
                    .Where(x => x.IdNaloga == idNaloga)
                    .ToListAsync();
                _context.DailyBeerShortages.RemoveRange(shortages);

                // Inventory resets + items (po danu naloga)
                var dayStartUtc = DateTime.SpecifyKind(report.Datum.ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc);
                var nextDayStartUtc = DateTime.SpecifyKind(report.Datum.AddDays(1).ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc);

                var resets = await _context.InventoryResets
                    .Where(r => r.DatumPopisa >= dayStartUtc && r.DatumPopisa < nextDayStartUtc)
                    .ToListAsync();

                if (resets.Count > 0)
                {
                    var resetIds = resets.Select(r => r.Id).ToList();

                    var resetItems = await _context.InventoryResetItems
                        .Where(i => resetIds.Contains(i.InventoryResetId))
                        .ToListAsync();

                    _context.InventoryResetItems.RemoveRange(resetItems);
                    _context.InventoryResets.RemoveRange(resets);
                }

              
                var trackedReport = await _context.DailyReports
                    .FirstOrDefaultAsync(x => x.IdNaloga == idNaloga);

                _context.DailyReports.Remove(trackedReport!);

                var taps = await _context.DailyBeerStateTaps.Where(t => t.IdNaloga == idNaloga).ToListAsync();
                _context.DailyBeerStateTaps.RemoveRange(taps);


                await _context.SaveChangesAsync();
                await tx.CommitAsync();
            }
            catch (Exception ex)
            {
                Console.WriteLine("=== DELETE FAILED ===");
                Console.WriteLine(ex.ToString()); // ispisuje stack + inner chain

                var e = ex;
                int depth = 0;
                while (e != null)
                {
                    Console.WriteLine($"--- INNER {depth} ---");
                    Console.WriteLine(e.GetType().FullName);
                    Console.WriteLine(e.Message);
                    e = e.InnerException;
                    depth++;
                }

                await tx.RollbackAsync();
                throw;
            }
        }


        public async Task<ProsutoResultDto> UpdateStatesAndRecalculateAsync(int idNaloga, List<UpdateDailyBeerStateDto> items)
        {
            if (idNaloga <= 0) throw new ArgumentException("IdNaloga nije validan.");
            if (items == null || items.Count == 0) throw new ArgumentException("Items lista je prazna.");


            foreach (var dto in items)
            {
                if (dto.IdPiva <= 0) throw new ArgumentException("IdPiva nije validan.");
                if (dto.Izmereno is < 0) throw new ArgumentException("Izmereno ne sme biti negativno.");
                if (dto.StanjeUProgramu is < 0) throw new ArgumentException("Stanje u programu ne sme biti negativno.");
                if (dto.Izmereno == null && dto.StanjeUProgramu == null && (dto.Tocilice == null || dto.Tocilice.Count == 0))
                    throw new ArgumentException("Moraš poslati bar jedno polje za update.");
            }


            var idPivaList = items.Select(x => x.IdPiva).Distinct().ToList();

            using var tx = await _context.Database.BeginTransactionAsync();

            var states = await _context.DailyBeerStates.Where(s => s.IdNaloga == idNaloga && idPivaList.Contains(s.IdPiva))
                .ToListAsync();

            var brojTocilica = await _context.Beers
    .Where(b => idPivaList.Contains(b.Id))
    .ToDictionaryAsync(b => b.Id, b => b.BrojTocilica);


            // Stare vrednosti (pre izmene), da bismo posle mogli da prepoznamo kopije u narednim danima
            var oldTapRows = await _context.DailyBeerStateTaps
                .AsNoTracking()
                .Where(t => t.IdNaloga == idNaloga && idPivaList.Contains(t.IdPiva))
                .ToListAsync();

            var oldByBeer = states
                .GroupBy(s => s.IdPiva)
                .ToDictionary(g => g.Key, g => new CarriedValues
                {
                    Izmereno = g.First().Izmereno,
                    Pos = g.First().StanjeUProgramu,
                    Taps = oldTapRows.Where(t => t.IdPiva == g.Key).ToDictionary(t => t.Tocilica, t => t.Izmereno)
                });

            var found = states.Select(s => s.IdPiva).ToHashSet();
            var missingIds = idPivaList.Where(id => !found.Contains(id)).ToList();

            if (missingIds.Count > 0)
            {
                // Pivo koje jos nema red u ovom nalogu (npr. novo ili tek aktivirano) -> napravi ga
                var beerNames = await _context.Beers
                    .Where(b => missingIds.Contains(b.Id))
                    .ToDictionaryAsync(b => b.Id, b => b.NazivPiva);

                foreach (var id in missingIds)
                {
                    if (!beerNames.TryGetValue(id, out var naziv))
                        throw new KeyNotFoundException($"Pivo sa ID {id} ne postoji.");

                    var newState = new DailyBeerState
                    {
                        IdNaloga = idNaloga,
                        IdPiva = id,
                        NazivPiva = naziv,
                        Izmereno = 0,
                        StanjeUProgramu = 0
                    };
                    _context.DailyBeerStates.Add(newState);
                    states.Add(newState);
                }
            }

            foreach (var s in states)
            {
                var dto = items.First(x => x.IdPiva == s.IdPiva);

                if (dto.Tocilice is { Count: > 0 })
                    s.Izmereno = await ApplyTapsAsync(idNaloga, s.IdPiva, brojTocilica[s.IdPiva], dto.Tocilice);
                else if (dto.Izmereno.HasValue)
                    s.Izmereno = dto.Izmereno.Value;

                if (dto.StanjeUProgramu.HasValue) s.StanjeUProgramu = dto.StanjeUProgramu.Value;
            }

            await _context.SaveChangesAsync();

            // Kopije dopune u narednom danu su napravljene od stare vrednosti ovog dana -> osvezi ih (task 033)
            await RebaseRestockSnapshotsAsync(idNaloga, idPivaList);

            await _dailyReportService.RecalculateProsutoJednogPivaAsync(idNaloga);

            var result = await _prosutoService.CalculateAndSaveAsync(idNaloga);

            // Kopije u narednim danima (pivo koje tog dana nije uneto) povuci za ispravljenim danom
            await PropagateCarriedValuesAsync(idNaloga, oldByBeer);

            //METODA KOJA RACUNA SVE SLEDECE NALOGE AKO SE DESI PROMENA ZA NEKI STARIJI NALOG!
            await RecalculateChainFromAsync(idNaloga);

            await tx.CommitAsync();
           
            return result;
        }

        private sealed class CarriedValues
        {
            public float Izmereno { get; set; }
            public float Pos { get; set; }
            public Dictionary<int, float> Taps { get; set; } = new();
        }

        // UpsertForReportAsync kopira juce vrednosti u danasnji red za pivo koje nije uneto.
        // Kad se juce kasnije ispravi, ta kopija bi ostala stara i pravila bi lazno odstupanje.
        // Zato: naredni dan se menja SAMO ako mu je vrednost jednaka staroj vrednosti izvora
        // (poredi se posebno vaga, POS i svaka tocilica). Sve sto je ucitano drugacije ostaje kako jeste.
        // Ide dan po dan unapred i staje kad nema vise kopija.
        private async Task PropagateCarriedValuesAsync(int idNaloga, Dictionary<int, CarriedValues> oldByBeer)
        {
            if (oldByBeer.Count == 0) return;

            var report = await _context.DailyReports
                .AsNoTracking()
                .FirstOrDefaultAsync(r => r.IdNaloga == idNaloga);
            if (report == null) return;

            var nextIds = await _context.DailyReports
                .AsNoTracking()
                .Where(r => r.Datum > report.Datum)
                .OrderBy(r => r.Datum)
                .Select(r => r.IdNaloga)
                .ToListAsync();

            var sourceId = idNaloga;
            var pending = oldByBeer;   // pivo -> vrednosti izvornog dana PRE izmene

            foreach (var nextId in nextIds)
            {
                if (pending.Count == 0) break;

                var beerIds = pending.Keys.ToList();

                var source = (await _context.DailyBeerStates
                        .AsNoTracking()
                        .Where(s => s.IdNaloga == sourceId && beerIds.Contains(s.IdPiva))
                        .ToListAsync())
                    .GroupBy(s => s.IdPiva)
                    .ToDictionary(g => g.Key, g => g.First());

                var sourceTaps = (await _context.DailyBeerStateTaps
                        .AsNoTracking()
                        .Where(t => t.IdNaloga == sourceId && beerIds.Contains(t.IdPiva))
                        .ToListAsync())
                    .GroupBy(t => t.IdPiva)
                    .ToDictionary(g => g.Key, g => g.ToDictionary(t => t.Tocilica, t => t.Izmereno));

                var nextStates = await _context.DailyBeerStates
                    .Where(s => s.IdNaloga == nextId && beerIds.Contains(s.IdPiva))
                    .ToListAsync();

                var nextTaps = await _context.DailyBeerStateTaps
                    .Where(t => t.IdNaloga == nextId && beerIds.Contains(t.IdPiva))
                    .ToListAsync();

                var nextPending = new Dictionary<int, CarriedValues>();

                foreach (var next in nextStates)
                {
                    if (!source.TryGetValue(next.IdPiva, out var src)) continue;

                    var old = pending[next.IdPiva];
                    var nextOld = new CarriedValues { Izmereno = next.Izmereno, Pos = next.StanjeUProgramu };
                    var changed = false;

                    if (next.Izmereno == old.Izmereno && next.Izmereno != src.Izmereno)
                    {
                        next.Izmereno = src.Izmereno;
                        changed = true;
                    }

                    if (next.StanjeUProgramu == old.Pos && next.StanjeUProgramu != src.StanjeUProgramu)
                    {
                        next.StanjeUProgramu = src.StanjeUProgramu;
                        changed = true;
                    }

                    sourceTaps.TryGetValue(next.IdPiva, out var srcTaps);

                    foreach (var tap in nextTaps.Where(t => t.IdPiva == next.IdPiva))
                    {
                        nextOld.Taps[tap.Tocilica] = tap.Izmereno;

                        if (old.Taps.TryGetValue(tap.Tocilica, out var oldTap) && tap.Izmereno == oldTap &&
                            srcTaps != null && srcTaps.TryGetValue(tap.Tocilica, out var newTap) && newTap != tap.Izmereno)
                        {
                            tap.Izmereno = newTap;
                            changed = true;
                        }
                    }

                    if (changed) nextPending[next.IdPiva] = nextOld;
                }

                await _context.SaveChangesAsync();

                // povucena kopija stanja moze biti izvor kopije dopune u sledecem danu (task 033)
                if (nextPending.Count > 0)
                    await RebaseRestockSnapshotsAsync(nextId, nextPending.Keys.ToList());

                pending = nextPending;
                sourceId = nextId;
            }
        }

        // AddQuantityBatchAsync pravi kopiju dopune: start = juce (popis tog dana, inace stanje) + dopuna.
        // Kopija ima prioritet nad juce u racunu, pa kad se juce kasnije ispravi ostaje stara
        // (audit 003 #2, PROD: Paulaner 17/18.12.2026). Ovde se kopije ciji je izvor sourceId
        // ponovo racunaju istim pravilom: Bure/Kafa dopuna na vagu i POS, Kesa samo na POS.
        // Ako je izvorni dan imao popis, start dolazi iz popisa i ne menja se.
        private async Task RebaseRestockSnapshotsAsync(int sourceId, List<int> beerIds)
        {
            if (beerIds.Count == 0) return;

            var snaps = await _context.DailyRestockSnapshots
                .Where(x => x.SourceIdNaloga == sourceId && beerIds.Contains(x.IdPiva))
                .ToListAsync();
            if (snaps.Count == 0) return;

            var source = await _context.DailyReports
                .AsNoTracking()
                .FirstOrDefaultAsync(r => r.IdNaloga == sourceId);
            if (source == null) return;

            var snapBeerIds = snaps.Select(s => s.IdPiva).Distinct().ToList();

            // isti popis kao pri pravljenju kopije (AddQuantityBatchAsync)
            var dayStartUtc = DateTime.SpecifyKind(source.Datum.ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc);
            var nextDayStartUtc = DateTime.SpecifyKind(source.Datum.AddDays(1).ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc);

            var reset = await _context.InventoryResets
                .AsNoTracking()
                .Where(r => r.DatumPopisa >= dayStartUtc && r.DatumPopisa < nextDayStartUtc)
                .OrderByDescending(r => r.DatumPopisa)
                .ThenByDescending(r => r.Id)
                .FirstOrDefaultAsync();

            var resetByBeer = new Dictionary<int, InventoryResetItem>();
            if (reset != null)
            {
                resetByBeer = (await _context.InventoryResetItems
                        .AsNoTracking()
                        .Where(i => i.InventoryResetId == reset.Id && snapBeerIds.Contains(i.IdPiva))
                        .ToListAsync())
                    .GroupBy(i => i.IdPiva)
                    .ToDictionary(g => g.Key, g => g.OrderByDescending(i => i.Id).First());
            }

            var stateByBeer = (await _context.DailyBeerStates
                    .AsNoTracking()
                    .Where(s => s.IdNaloga == sourceId && snapBeerIds.Contains(s.IdPiva))
                    .ToListAsync())
                .GroupBy(s => s.IdPiva)
                .ToDictionary(g => g.Key, g => g.OrderByDescending(x => x.IdStanja).First());

            var tipByBeer = await _context.Beers
                .AsNoTracking()
                .Where(b => snapBeerIds.Contains(b.Id))
                .ToDictionaryAsync(b => b.Id, b => b.TipMerenja);

            var now = DateTime.UtcNow;

            foreach (var snap in snaps)
            {
                float baseIzmereno, basePos;
                if (resetByBeer.TryGetValue(snap.IdPiva, out var ri))
                {
                    baseIzmereno = ri.IzmerenoSnapshot;
                    basePos = ri.PosSnapshot;
                }
                else if (stateByBeer.TryGetValue(snap.IdPiva, out var st))
                {
                    baseIzmereno = st.Izmereno;
                    basePos = st.StanjeUProgramu;
                }
                else continue; // nema izvora -> ne diramo

                var tip = tipByBeer.TryGetValue(snap.IdPiva, out var t) ? t?.Trim().ToLowerInvariant() : null;

                float newIzmereno, newPos;
                if (tip == "bure" || tip == "kafa")
                {
                    newIzmereno = baseIzmereno + snap.AddedQuantity;
                    newPos = basePos + snap.AddedQuantity;
                }
                else if (tip == "kesa")
                {
                    newIzmereno = baseIzmereno;
                    newPos = basePos + snap.AddedQuantity;
                }
                else continue;

                if (snap.IzmerenoSnapshot == newIzmereno && snap.PosSnapshot == newPos) continue;

                snap.IzmerenoSnapshot = newIzmereno;
                snap.PosSnapshot = newPos;
                snap.UpdatedAt = now;
            }

            await _context.SaveChangesAsync();
        }

        public async Task RecalculateChainFromAsync(int idNaloga)
        {
            var report = await _context.DailyReports
                .AsNoTracking()
                .FirstOrDefaultAsync(r => r.IdNaloga == idNaloga);
            if(report == null)
            {
                throw new ArgumentException("Dnevni nalog ne postoji.");
            }

            var baseDate = report.Datum;

            var nextIds = await _context.DailyReports
                .AsNoTracking()
                .Where(r => r.Datum > baseDate)
                .OrderBy(r => r.Datum)
                .Select(r => r.IdNaloga)
                .ToListAsync();

            foreach(var nextId in nextIds)
            {
                
                await _prosutoService.CalculateAndSaveAsync(nextId);
                await _beerService.SaveDailyBeerShortageAsync(nextId);
                await _dailyReportService.RecalculateProsutoJednogPivaAsync(nextId);
            }

        }

        public async Task<DailyCleaningSnapshot> UpsertCleaningSnapshotAsync(UpsertCleaningSnapshotDto dto)
        {
            if (dto.IdNaloga <= 0) throw new ArgumentException("IdNaloga nije validan.");
            if (dto.IdPiva <= 0) throw new ArgumentException("IdPiva nije validan.");
            if (dto.Tocilica < 1) throw new ArgumentException("Tocilica nije validna.");
            if (dto.BrojacStart < 0) throw new ArgumentException("BrojacStart ne moze biti negativan.");

            var existing = await _context.DailyCleaningSnapshots.FirstOrDefaultAsync
                (x => x.IdNaloga == dto.IdNaloga && x.IdPiva == dto.IdPiva && x.Tocilica == dto.Tocilica);

            if (existing == null)
            {
                var row = new DailyCleaningSnapshot
                {
                    IdPiva = dto.IdPiva,
                    IdNaloga = dto.IdNaloga,
                    Tocilica = dto.Tocilica,
                    Datum = dto.Datum,
                    BrojacStartAfterCleaning = dto.BrojacStart
                };
                _context.DailyCleaningSnapshots.Add(row);
                await _context.SaveChangesAsync();
                return row;
            }
            else
            {
                existing.BrojacStartAfterCleaning = dto.BrojacStart;
                await _context.SaveChangesAsync();
                return existing;
            }
        }

        public async Task<List<DailyCleaningSnapshot>> UpsertCleaningSnapshotsBatchAsync(
           UpsertCleaningSnapshotBatchDto dto)
        {

            if (dto.Items == null || dto.Items.Count == 0)
                throw new ArgumentException("Items je prazan.");

            var normalized = dto.Items
                .GroupBy(x => (x.IdPiva, x.Tocilica))
                .Select(g => g.Last())
                .ToList();

            foreach (var item in normalized)
            {
                if (item.IdPiva <= 0) throw new ArgumentException("IdPiva nije validan.");
                if (item.Tocilica < 1) throw new ArgumentException("Tocilica nije validna.");
                if (item.BrojacStart < 0) throw new ArgumentException("BrojacStart ne moze biti negativan.");
            }

            var beerIds = normalized.Select(x => x.IdPiva).Distinct().ToList();

            await using var tx = await _context.Database.BeginTransactionAsync();

            var existingRows = await _context.DailyCleaningSnapshots
                        .Where(x => x.IdNaloga == dto.IdNaloga && beerIds.Contains(x.IdPiva))
                        .ToListAsync();

            var existingMap = existingRows.ToDictionary(x => (x.IdPiva, x.Tocilica));

            var touched = new List<DailyCleaningSnapshot>();

            foreach (var item in normalized)
            {
                if (existingMap.TryGetValue((item.IdPiva, item.Tocilica), out var existing))
                {
                    existing.BrojacStartAfterCleaning = item.BrojacStart;
                    touched.Add(existing);
                }
                else
                {
                    var row = new DailyCleaningSnapshot
                    {
                        IdPiva = item.IdPiva,
                        IdNaloga = dto.IdNaloga,
                        Tocilica = item.Tocilica,
                        Datum = dto.Datum,
                        BrojacStartAfterCleaning = item.BrojacStart
                    };
                    _context.DailyCleaningSnapshots.Add(row);
                    touched.Add(row);
                }
            }
            await _context.SaveChangesAsync();
            await tx.CommitAsync();
            return touched;
        }

        private async Task<float> ApplyTapsAsync(int idNaloga, int idPiva, int brojTocilica, List<TapValueDto> incoming)
        {
            var existing = await _context.DailyBeerStateTaps
                .Where(t => t.IdNaloga == idNaloga && t.IdPiva == idPiva)
                .ToListAsync();

            // dan koji je vec snimljen sa vise tocilica zadrzava svoj broj
            var n = Math.Max(brojTocilica, existing.Count == 0 ? 0 : existing.Max(t => t.Tocilica));

            var inc = incoming
                .Where(x => x != null)
                .GroupBy(x => x.Tocilica)
                .ToDictionary(g => g.Key, g => g.Last().Izmereno);

            if (inc.Keys.Any(k => k < 1 || k > n))
                throw new ArgumentException("Nevalidan broj tocilice.");

            float sum = 0;
            for (int t = 1; t <= n; t++)
            {
                var row = existing.FirstOrDefault(e => e.Tocilica == t);
                float? val = inc.TryGetValue(t, out var v) && v.HasValue ? v : row?.Izmereno;

                if (val == null) throw new ArgumentException($"Unesi brojac za tocilicu {t}.");
                if (val < 0) throw new ArgumentException("Izmereno ne moze biti negativno.");

                if (row == null)
                    _context.DailyBeerStateTaps.Add(new DailyBeerStateTap
                    {
                        IdNaloga = idNaloga,
                        IdPiva = idPiva,
                        Tocilica = t,
                        Izmereno = val.Value
                    });
                else
                    row.Izmereno = val.Value;

                sum += val.Value;
            }
            return sum;
        }




    }
}
