using OLDBRICK_STANJE_ARTIKALA_APP.DTOs.Beers;
using OLDBRICK_STANJE_ARTIKALA_APP.DTOs.DailyReports;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Tests
{
    /// <summary>Karakterizacioni testovi za dopune, popis i prenos stanja na sledeci dan.</summary>
    public class RestockAndInventoryTests
    {
        private static void Eq(float expected, float actual) => Assert.Equal(expected, actual, 2);

        [Fact]
        public async Task Dopuna_bure_dodaje_na_vagu_i_pos_a_kesa_samo_na_pos()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var k = env.AddBeer("K", "Kesa");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 100);
            env.AddState(r1, k, 1000, 500);

            await env.States.AddQuantityBatchAsync(r2.IdNaloga, new List<AddMoreBeerQuantityDto>
            {
                new() { IdPiva = a.Id, Kolicina = 50 },
                new() { IdPiva = k.Id, Kolicina = 20 }
            });

            env.Ctx.ChangeTracker.Clear();
            var snapA = env.Ctx.DailyRestockSnapshots.Single(s => s.IdNaloga == r2.IdNaloga && s.IdPiva == a.Id);
            Eq(150, snapA.IzmerenoSnapshot);
            Eq(150, snapA.PosSnapshot);
            Eq(50, snapA.AddedQuantity);

            var snapK = env.Ctx.DailyRestockSnapshots.Single(s => s.IdNaloga == r2.IdNaloga && s.IdPiva == k.Id);
            Eq(1000, snapK.IzmerenoSnapshot);   // brojac se ne menja
            Eq(520, snapK.PosSnapshot);
            Eq(20, snapK.AddedQuantity);

            Assert.Equal(2, env.Ctx.Restocks.Count(x => x.IdNaloga == r2.IdNaloga));
        }

        [Fact]
        public async Task Popis_snima_izmereno_a_pos_je_isti_osim_za_aktivnu_kesu_gde_se_uzima_rucni_pos()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var k = env.AddBeer("K", "Kesa");
            var r1 = env.AddReport(TestEnv.D(10));
            env.AddState(r1, a, 100, 95);
            env.AddState(r1, k, 1000, 480);

            await env.Reports.CreateInventoryDate(new CreateInventoryResetDto
            {
                DatumPopisa = TestEnv.D(10),
                KesaPosOverrides = new List<KesaPosOverrideDto> { new() { IdPiva = k.Id, PosValue = 500 } }
            });

            env.Ctx.ChangeTracker.Clear();
            var itemA = env.Ctx.InventoryResetItems.Single(i => i.IdPiva == a.Id);
            Eq(100, itemA.IzmerenoSnapshot);
            Eq(100, itemA.PosSnapshot);          // POS se izjednacava sa izmerenim (a ne 95)
            var itemK = env.Ctx.InventoryResetItems.Single(i => i.IdPiva == k.Id);
            Eq(1000, itemK.IzmerenoSnapshot);
            Eq(500, itemK.PosSnapshot);
        }

        // Task 014: neaktivna kesa je na popisu dobijala POS = brojac (PROD: Blank 03.09., Lav 03.05.).
        [Fact]
        public async Task Popis_neaktivne_kese_zadrzava_pos_iz_stanja_a_ne_brojac()
        {
            using var env = new TestEnv();
            var k = env.AddBeer("Blank", "Kesa", active: false);
            var r1 = env.AddReport(TestEnv.D(10));
            env.AddState(r1, k, 2089.73f, 12.85f);

            await env.Reports.CreateInventoryDate(new CreateInventoryResetDto
            {
                DatumPopisa = TestEnv.D(10),
                KesaPosOverrides = new()
            });

            env.Ctx.ChangeTracker.Clear();
            var item = env.Ctx.InventoryResetItems.Single(i => i.IdPiva == k.Id);
            Eq(2089.73f, item.IzmerenoSnapshot);
            Eq(12.85f, item.PosSnapshot);

            var diff = await env.Analytics.GetInventoryDifferencesAsync(TestEnv.D(10));
            Eq(0, diff.Single(d => d.IdPiva == k.Id).Razlika!.Value);
        }

        [Fact]
        public async Task Posle_popisa_neaktivna_kesa_vracena_u_prodaju_nastavlja_od_pravog_pos()
        {
            using var env = new TestEnv();
            var k = env.AddBeer("Blank", "Kesa", active: false);
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, k, 2089.73f, 12.85f);

            await env.Reports.CreateInventoryDate(new CreateInventoryResetDto
            {
                DatumPopisa = TestEnv.D(10),
                KesaPosOverrides = new()
            });

            // kesa se vraca u prodaju; unosi se samo brojac, POS se nasledjuje iz popisa
            env.Ctx.ChangeTracker.Clear();
            var beer = env.Ctx.Beers.Single(b => b.Id == k.Id);
            beer.IsActive = true;
            env.Ctx.SaveChanges();

            await env.States.UpsertForReportAsync(r2.IdNaloga, new List<UpsertDailyBeerStateDto>
            {
                new() { BeerId = k.Id, Izmereno = 2095.73f }
            });

            var s = env.StateFromDb(r2.IdNaloga, k.Id);
            Eq(12.85f, s.StanjeUProgramu);
        }

        [Fact]
        public async Task Popis_za_isti_datum_ne_moze_dvaput()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            env.AddState(r1, a, 100, 100);
            var dto = new CreateInventoryResetDto { DatumPopisa = TestEnv.D(10), KesaPosOverrides = new() };

            await env.Reports.CreateInventoryDate(dto);

            await Assert.ThrowsAsync<ArgumentException>(() => env.Reports.CreateInventoryDate(dto));
        }

        [Fact]
        public async Task Unos_novog_dana_kopira_juce_vrednosti_za_pivo_koje_nije_poslato()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 100);

            await env.States.UpsertForReportAsync(r2.IdNaloga, new List<UpsertDailyBeerStateDto>());

            var s = env.StateFromDb(r2.IdNaloga, a.Id);
            Eq(100, s.Izmereno);
            Eq(100, s.StanjeUProgramu);
        }

        [Fact]
        public async Task Pivo_bez_istorije_i_bez_unosa_ne_dobija_prazan_red()
        {
            using var env = new TestEnv();
            env.AddBeer("Novo", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));

            await env.States.UpsertForReportAsync(r1.IdNaloga, new List<UpsertDailyBeerStateDto>());

            env.Ctx.ChangeTracker.Clear();
            Assert.Empty(env.Ctx.DailyBeerStates.Where(s => s.IdNaloga == r1.IdNaloga));
        }
    }
}
