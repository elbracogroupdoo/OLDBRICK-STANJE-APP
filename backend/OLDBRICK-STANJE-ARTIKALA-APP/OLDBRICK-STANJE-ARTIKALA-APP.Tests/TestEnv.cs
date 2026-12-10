using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using OLDBRICK_STANJE_ARTIKALA_APP.Data;
using OLDBRICK_STANJE_ARTIKALA_APP.Entities;
using OLDBRICK_STANJE_ARTIKALA_APP.Services.Analytics;
using OLDBRICK_STANJE_ARTIKALA_APP.Services.BeerServices;
using OLDBRICK_STANJE_ARTIKALA_APP.Services.DailyReports;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Tests
{
    /// <summary>
    /// Izolovano okruzenje za jedan test: EF InMemory baza (nikad DEV/PROD) + pravi servisi.
    /// Ogranicenja InMemory-ja: nema transakcija (ignorisemo upozorenje), nema unique indeksa,
    /// DEFAULT now() se ne izvrsava (CreatedAt/UpdatedAt postavljamo ovde rucno).
    /// </summary>
    public sealed class TestEnv : IDisposable
    {
        public AppDbContext Ctx { get; }
        public TapBaselineService Taps { get; }
        public ProsutoService Prosuto { get; }
        public BeerService Beers { get; }
        public DailyReportService Reports { get; }
        public DailyBeerStateService States { get; }
        public RestockService Restocks { get; }
        public AnalyticsService Analytics { get; }

        private DateTime _clock = new(2025, 1, 1, 8, 0, 0, DateTimeKind.Utc);

        public TestEnv()
        {
            var options = new DbContextOptionsBuilder<AppDbContext>()
                .UseInMemoryDatabase(Guid.NewGuid().ToString())
                .ConfigureWarnings(w => w.Ignore(InMemoryEventId.TransactionIgnoredWarning))
                .Options;

            Ctx = new AppDbContext(options);
            Taps = new TapBaselineService(Ctx);
            Prosuto = new ProsutoService(Ctx, Taps);
            Beers = new BeerService(Ctx, Prosuto);
            Reports = new DailyReportService(Ctx, Prosuto, Taps);
            States = new DailyBeerStateService(Ctx, Prosuto, Reports, Beers);
            Restocks = new RestockService(Ctx, Prosuto, Beers, Reports);
            Analytics = new AnalyticsService(Ctx);
        }

        // Rastuce vreme da sortiranja po CreatedAt/UpdatedAt budu deterministicka.
        private DateTime Now() => _clock = _clock.AddSeconds(1);

        public static DateOnly D(int day) => new(2025, 1, day);

        public Beer AddBeer(string naziv, string tip, int tocilica = 1, bool active = true)
        {
            var b = new Beer { NazivPiva = naziv, TipMerenja = tip, BrojTocilica = tocilica, IsActive = active, CreatedAt = Now() };
            Ctx.Beers.Add(b);
            Ctx.SaveChanges();
            return b;
        }

        public DailyReport AddReport(DateOnly datum)
        {
            var r = new DailyReport { Datum = datum, CreatedAt = Now() };
            Ctx.DailyReports.Add(r);
            Ctx.SaveChanges();
            return r;
        }

        public DailyBeerState AddState(DailyReport r, Beer b, float izmereno, float pos)
        {
            var s = new DailyBeerState
            {
                IdNaloga = r.IdNaloga,
                IdPiva = b.Id,
                NazivPiva = b.NazivPiva,
                Izmereno = izmereno,
                StanjeUProgramu = pos,
                CreatedAt = Now()
            };
            Ctx.DailyBeerStates.Add(s);
            Ctx.SaveChanges();
            return s;
        }

        /// <summary>Brojaci po tocilicama (1..n) za dati dan; zbir mora da se slaze sa DailyBeerState.Izmereno.</summary>
        public void AddTaps(DailyReport r, Beer b, params float[] brojaci)
        {
            for (int i = 0; i < brojaci.Length; i++)
                Ctx.DailyBeerStateTaps.Add(new DailyBeerStateTap
                {
                    IdNaloga = r.IdNaloga,
                    IdPiva = b.Id,
                    Tocilica = i + 1,
                    Izmereno = brojaci[i],
                    CreatedAt = Now()
                });
            Ctx.SaveChanges();
        }

        public InventoryReset AddReset(DateOnly datum, params (Beer beer, float vaga, float pos)[] items)
        {
            var reset = new InventoryReset
            {
                DatumPopisa = DateTime.SpecifyKind(datum.ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc),
                CreatedAt = Now()
            };
            Ctx.InventoryResets.Add(reset);
            Ctx.SaveChanges();

            foreach (var it in items)
                Ctx.InventoryResetItems.Add(new InventoryResetItem
                {
                    InventoryResetId = reset.Id,
                    IdPiva = it.beer.Id,
                    NazivPiva = it.beer.NazivPiva,
                    IzmerenoSnapshot = it.vaga,
                    PosSnapshot = it.pos,
                    CreatedAt = Now()
                });
            Ctx.SaveChanges();
            return reset;
        }

        public DailyRestockSnapshot AddRestockSnapshot(DailyReport r, DailyReport source, Beer b, float add, float izmereno, float pos)
        {
            var now = Now();
            var s = new DailyRestockSnapshot
            {
                IdNaloga = r.IdNaloga,
                IdPiva = b.Id,
                AddedQuantity = add,
                IzmerenoSnapshot = izmereno,
                PosSnapshot = pos,
                SourceDate = source.Datum,
                SourceIdNaloga = source.IdNaloga,
                CreatedAt = now,
                UpdatedAt = now
            };
            Ctx.DailyRestockSnapshots.Add(s);
            Ctx.SaveChanges();
            return s;
        }

        public Restock AddRestock(DailyReport r, Beer b, float quantity)
        {
            var x = new Restock { IdNaloga = r.IdNaloga, IdPiva = b.Id, Quantity = quantity, CreatedAt = Now() };
            Ctx.Restocks.Add(x);
            Ctx.SaveChanges();
            return x;
        }

        public DailyCleaningSnapshot AddCleaning(DailyReport r, Beer b, float brojacStart, int tocilica = 1)
        {
            var c = new DailyCleaningSnapshot
            {
                IdNaloga = r.IdNaloga,
                IdPiva = b.Id,
                Datum = r.Datum,
                BrojacStartAfterCleaning = brojacStart,
                Tocilica = tocilica,
                CreatedAt = Now()
            };
            Ctx.DailyCleaningSnapshots.Add(c);
            Ctx.SaveChanges();
            return c;
        }

        /// <summary>Cita stvarno stanje iz baze (bez trackovanih kopija).</summary>
        public DailyReport ReportFromDb(int idNaloga)
        {
            Ctx.ChangeTracker.Clear();
            return Ctx.DailyReports.AsNoTracking().First(x => x.IdNaloga == idNaloga);
        }

        public DailyBeerState StateFromDb(int idNaloga, int idPiva)
        {
            Ctx.ChangeTracker.Clear();
            return Ctx.DailyBeerStates.AsNoTracking().First(x => x.IdNaloga == idNaloga && x.IdPiva == idPiva);
        }

        public void Dispose() => Ctx.Dispose();
    }
}
