namespace OLDBRICK_STANJE_ARTIKALA_APP.Tests
{
    /// <summary>
    /// Popravka 003 #4: ProsutoJednogPiva = apsolutna vrednost NEGATIVNOG odstupanja, iz istog izvora
    /// kao dnevni total i manjak (GetAllStatesByIdNaloga), za obe putanje racunanja.
    /// </summary>
    public class ProsutoJednogPivaTests
    {
        private static void Eq(float expected, float actual) => Assert.Equal(expected, actual, 2);

        [Fact]
        public async Task Vaga_veca_od_kucanog_je_prosuto()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 100);
            env.AddState(r2, a, 88, 90);   // vaga 12, pos 10 -> odstupanje -2

            await env.Reports.RecalculateProsutoJednogPivaAsync(r2.IdNaloga);

            Eq(2, env.StateFromDb(r2.IdNaloga, a.Id).ProsutoJednogPiva);
        }

        [Fact]
        public async Task Pozitivno_odstupanje_nije_prosuto()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 100);
            env.AddState(r2, a, 90, 85);   // vaga 10, pos 15 -> +5

            await env.Reports.RecalculateProsutoJednogPivaAsync(r2.IdNaloga);

            Eq(0, env.StateFromDb(r2.IdNaloga, a.Id).ProsutoJednogPiva);
        }

        [Fact]
        public async Task Kesa_prosuto_se_racuna_iz_brojaca()
        {
            using var env = new TestEnv();
            var k = env.AddBeer("K", "Kesa");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, k, 1000, 500);
            env.AddState(r2, k, 1030, 480);   // vaga 30, pos 20 -> -10

            await env.Reports.RecalculateProsutoJednogPivaAsync(r2.IdNaloga);

            Eq(10, env.StateFromDb(r2.IdNaloga, k.Id).ProsutoJednogPiva);
        }

        [Fact]
        public async Task Kafa_je_i_dalje_uracunata_u_prosuto_jednog_piva()
        {
            using var env = new TestEnv();
            var f = env.AddBeer("F", "Kafa");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, f, 50, 50);
            env.AddState(r2, f, 40, 45);   // vaga 10, pos 5 -> -5

            await env.Reports.RecalculateProsutoJednogPivaAsync(r2.IdNaloga);

            Eq(5, env.StateFromDb(r2.IdNaloga, f.Id).ProsutoJednogPiva);
        }

        [Fact]
        public async Task Prvi_nalog_bez_prethodnog_ima_prosuto_nula()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            env.AddState(r1, a, 100, 90);

            await env.Reports.RecalculateProsutoJednogPivaAsync(r1.IdNaloga);

            Eq(0, env.StateFromDb(r1.IdNaloga, a.Id).ProsutoJednogPiva);
        }

        [Fact]
        public async Task Putanja_calculate_for_each_beer_daje_isto_sa_dopunom()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 100);
            env.AddRestockSnapshot(r2, r1, a, add: 50, izmereno: 150, pos: 150);
            env.AddState(r2, a, 138, 140);   // odstupanje -2

            var states = await env.Prosuto.CalculateAndUpdateProsutoForReportAsync(r2.IdNaloga);

            Eq(2, states.Single().ProsutoJednogPiva);
        }

        [Fact]
        public async Task Putanja_calculate_for_each_beer_baca_gresku_kad_nema_stanja()
        {
            using var env = new TestEnv();
            env.AddBeer("A", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));

            await Assert.ThrowsAsync<ArgumentException>(() => env.Prosuto.CalculateAndUpdateProsutoForReportAsync(r1.IdNaloga));
        }

        [Fact]
        public async Task Prosuto_jednog_piva_je_suprotno_od_manjka_za_isto_pivo()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 100);
            env.AddState(r2, a, 88, 90);

            await env.Reports.RecalculateProsutoJednogPivaAsync(r2.IdNaloga);
            await env.Beers.SaveDailyBeerShortageAsync(r2.IdNaloga);

            env.Ctx.ChangeTracker.Clear();
            var manjak = env.Ctx.DailyBeerShortages.Single(x => x.IdNaloga == r2.IdNaloga).Manjak;
            Eq(-manjak, env.StateFromDb(r2.IdNaloga, a.Id).ProsutoJednogPiva);
        }
    }
}
