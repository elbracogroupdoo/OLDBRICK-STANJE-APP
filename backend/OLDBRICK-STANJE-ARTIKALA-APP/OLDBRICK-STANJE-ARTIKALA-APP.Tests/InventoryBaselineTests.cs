namespace OLDBRICK_STANJE_ARTIKALA_APP.Tests
{
    /// <summary>
    /// Popravka 003 #3: sve putanje racunanja koriste isto pravilo za popis kao CalculateAndSaveAsync:
    /// poslednji popis PRE tog dana, ali samo ako je prethodni nalog na dan popisa ili pre njega.
    /// </summary>
    public class InventoryBaselineTests
    {
        private static void Eq(float expected, float actual) => Assert.Equal(expected, actual, 2);

        [Fact]
        public async Task Rupa_posle_popisa_Bure_start_je_iz_popisa_u_sve_tri_putanje()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r3 = env.AddReport(TestEnv.D(12));        // nema naloga za 11.
            env.AddState(r1, a, 100, 95);                 // TAB3 POS = 95
            env.AddReset(TestEnv.D(10), (a, 100, 100));   // popis izjednacava POS sa vagom
            env.AddState(r3, a, 90, 90);

            var saved = await env.Prosuto.CalculateAndSaveAsync(r3.IdNaloga);
            var view = await env.Prosuto.GetAllStatesByIdNaloga(r3.IdNaloga);
            var (totals, _, _) = await env.Prosuto.CalcProsutoForPotrosnjaVagaAndPos(r3.IdNaloga);

            Eq(100, saved.Items.Single().PosStart);
            Eq(100, view.Items.Single().PosStart);
            Eq(100, totals.Items.Single().PosStart);
            Eq(0, view.Items.Single().Odstupanje);        // 10 - 10
        }

        [Fact]
        public async Task Rupa_posle_popisa_manjak_se_slaze_sa_sacuvanim_totalom()
        {
            using var env = new TestEnv();
            var k = env.AddBeer("K", "Kesa");
            var r1 = env.AddReport(TestEnv.D(10));
            var r3 = env.AddReport(TestEnv.D(12));
            env.AddState(r1, k, 1000, 480);
            env.AddReset(TestEnv.D(10), (k, 1000, 500));
            env.AddState(r3, k, 1030, 470);

            var saved = await env.Prosuto.CalculateAndSaveAsync(r3.IdNaloga);
            await env.Beers.SaveDailyBeerShortageAsync(r3.IdNaloga);

            env.Ctx.ChangeTracker.Clear();
            var manjak = env.Ctx.DailyBeerShortages.Single(x => x.IdNaloga == r3.IdNaloga).Manjak;
            Eq(saved.TotalProsuto, manjak);               // oba 0 (ranije: 0 naspram -20)
        }

        [Fact]
        public async Task Bez_rupe_popis_dan_pre_start_je_iz_popisa_kao_i_ranije()
        {
            using var env = new TestEnv();
            var k = env.AddBeer("K", "Kesa");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, k, 1000, 480);
            env.AddReset(TestEnv.D(10), (k, 1000, 500));
            env.AddState(r2, k, 1030, 470);

            var view = await env.Prosuto.GetAllStatesByIdNaloga(r2.IdNaloga);

            Eq(500, view.Items.Single().PosStart);
        }

        [Fact]
        public async Task Popis_ranije_a_nalog_izmedju_postoji_start_je_iz_prethodnog_naloga()
        {
            using var env = new TestEnv();
            var k = env.AddBeer("K", "Kesa");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            var r3 = env.AddReport(TestEnv.D(12));
            env.AddState(r1, k, 1000, 480);
            env.AddReset(TestEnv.D(10), (k, 1000, 500));
            env.AddState(r2, k, 1030, 470);
            env.AddState(r3, k, 1060, 440);

            var saved = await env.Prosuto.CalculateAndSaveAsync(r3.IdNaloga);
            var view = await env.Prosuto.GetAllStatesByIdNaloga(r3.IdNaloga);

            Eq(470, saved.Items.Single().PosStart);       // kraj dana 11, popis se ne koristi
            Eq(470, view.Items.Single().PosStart);
        }

        [Fact]
        public async Task Bez_popisa_nista_se_ne_menja()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r3 = env.AddReport(TestEnv.D(12));
            env.AddState(r1, a, 100, 95);
            env.AddState(r3, a, 90, 90);

            var view = await env.Prosuto.GetAllStatesByIdNaloga(r3.IdNaloga);

            Eq(95, view.Items.Single().PosStart);         // prethodni nalog, nema popisa
        }
    }
}
