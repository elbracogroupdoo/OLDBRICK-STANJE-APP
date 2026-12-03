using OLDBRICK_STANJE_ARTIKALA_APP.DTOs.Beers;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Tests
{
    /// <summary>
    /// Popravka 003 #1: ispravka starijeg dana povlaci za sobom SAMO kopije u narednim danima
    /// (vrednosti jednake staroj vrednosti izvora). Sve sto je uneto drugacije ostaje.
    /// </summary>
    public class CarriedValuesPropagationTests
    {
        private static void Eq(float expected, float actual) => Assert.Equal(expected, actual, 2);

        private static List<UpdateDailyBeerStateDto> Update(int idPiva, float? izmereno = null, float? pos = null)
            => new() { new UpdateDailyBeerStateDto { IdPiva = idPiva, Izmereno = izmereno, StanjeUProgramu = pos } };

        [Fact]
        public async Task Kopija_se_prosiruje_kroz_vise_dana()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            var r3 = env.AddReport(TestEnv.D(12));
            env.AddState(r1, a, 100, 100);
            await env.States.UpsertForReportAsync(r2.IdNaloga, new List<UpsertDailyBeerStateDto>()); // 100/100
            await env.States.UpsertForReportAsync(r3.IdNaloga, new List<UpsertDailyBeerStateDto>()); // 100/100

            await env.States.UpdateStatesAndRecalculateAsync(r1.IdNaloga, Update(a.Id, izmereno: 95));

            Eq(95, env.StateFromDb(r2.IdNaloga, a.Id).Izmereno);
            Eq(95, env.StateFromDb(r3.IdNaloga, a.Id).Izmereno);
            Eq(0, env.ReportFromDb(r2.IdNaloga).TotalProsuto);
            Eq(0, env.ReportFromDb(r3.IdNaloga).TotalProsuto);
        }

        [Fact]
        public async Task Vrednost_koja_je_uneta_drugacije_od_kopije_ostaje_nepromenjena()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 100);
            env.AddState(r2, a, 90, 90);   // stvarno uneto, nije kopija

            await env.States.UpdateStatesAndRecalculateAsync(r1.IdNaloga, Update(a.Id, izmereno: 95));

            var s2 = env.StateFromDb(r2.IdNaloga, a.Id);
            Eq(90, s2.Izmereno);
            Eq(90, s2.StanjeUProgramu);
        }

        [Fact]
        public async Task Kopija_se_prati_posebno_za_vagu_i_za_pos()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 100);
            env.AddState(r2, a, 100, 80);   // vaga je kopija, POS je uneto

            await env.States.UpdateStatesAndRecalculateAsync(r1.IdNaloga, Update(a.Id, izmereno: 95, pos: 90));

            var s2 = env.StateFromDb(r2.IdNaloga, a.Id);
            Eq(95, s2.Izmereno);    // povucena
            Eq(80, s2.StanjeUProgramu); // ostaje
        }

        [Fact]
        public async Task Kesa_sa_tocilicama_kopija_brojaca_se_povlaci_po_tocilici()
        {
            using var env = new TestEnv();
            var k = env.AddBeer("K", "Kesa", tocilica: 2);
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, k, 150, 500);
            env.AddTaps(r1, k, 100, 50);
            await env.States.UpsertForReportAsync(r2.IdNaloga, new List<UpsertDailyBeerStateDto>()); // kopira 100 / 50

            await env.States.UpdateStatesAndRecalculateAsync(r1.IdNaloga, new List<UpdateDailyBeerStateDto>
            {
                new() { IdPiva = k.Id, Tocilice = new() { new TapValueDto { Tocilica = 1, Izmereno = 110 } } }
            });

            env.Ctx.ChangeTracker.Clear();
            var taps2 = env.Ctx.DailyBeerStateTaps.Where(t => t.IdNaloga == r2.IdNaloga && t.IdPiva == k.Id)
                .OrderBy(t => t.Tocilica).ToList();
            Eq(110, taps2[0].Izmereno);
            Eq(50, taps2[1].Izmereno);
            Eq(160, env.StateFromDb(r2.IdNaloga, k.Id).Izmereno);

            var res = await env.Prosuto.CalculateAndSaveAsync(r2.IdNaloga);
            Eq(0, res.Items.Single().VagaPotrosnja);
        }

        [Fact]
        public async Task Dan_bez_izmene_vrednosti_nista_ne_menja()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 100);
            env.AddState(r2, a, 90, 90);

            // izmena iste vrednosti (100 -> 100) ne sme nista da promeni u narednom danu
            await env.States.UpdateStatesAndRecalculateAsync(r1.IdNaloga, Update(a.Id, izmereno: 100));

            var s2 = env.StateFromDb(r2.IdNaloga, a.Id);
            Eq(90, s2.Izmereno);
            Eq(90, s2.StanjeUProgramu);
        }
    }
}
