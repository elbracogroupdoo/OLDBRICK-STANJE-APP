using OLDBRICK_STANJE_ARTIKALA_APP.DTOs.Beers;
using OLDBRICK_STANJE_ARTIKALA_APP.DTOs.DailyReports;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Tests
{
    /// <summary>
    /// Testovi za nalaze iz tasks/003, napisani prema ISPRAVNOM ponasanju (odluke vlasnika u tasks/004).
    /// </summary>
    public class KnownFindingsTests
    {
        // Potvrdjeno pokretanjem: svi ovi testovi trenutno PADAJU (nalazi iz audita su stvarni).
        // Skinuti Skip kad se nalaz popravi (taskovi 005+).
        private const string SkipReason = "Poznat nalaz iz tasks/003 - ceka popravku (task 005+)";

        private static void Eq(float expected, float actual) => Assert.Equal(expected, actual, 2);

        // 003 #1: ispravka juce ne sme da pravi lazno odstupanje za pivo koje danas nije uneto.
        [Fact(Skip = SkipReason)]
        public async Task Nalaz1_ispravka_juce_ne_pravi_potrosnju_za_neuneto_pivo_danas()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 100);
            await env.States.UpsertForReportAsync(r2.IdNaloga, new List<UpsertDailyBeerStateDto>()); // kopira 100/100

            await env.States.UpdateStatesAndRecalculateAsync(r1.IdNaloga,
                new List<UpdateDailyBeerStateDto> { new() { IdPiva = a.Id, Izmereno = 95 } });

            var res = await env.Prosuto.CalculateAndSaveAsync(r2.IdNaloga);
            Eq(0, res.Items.Single().VagaPotrosnja);
            Eq(0, res.TotalProsuto);
        }

        // 003 #3: za popis vazi "poslednji popis pre tog dana", i kad nalog za juce ne postoji.
        [Fact(Skip = SkipReason)]
        public async Task Nalaz3_rupa_u_datumima_obe_putanje_koriste_isti_start_iz_popisa()
        {
            using var env = new TestEnv();
            var k = env.AddBeer("K", "Kesa");
            var r1 = env.AddReport(TestEnv.D(10));
            var r3 = env.AddReport(TestEnv.D(12)); // nema naloga za 11.
            env.AddState(r1, k, 1000, 480);
            env.AddReset(TestEnv.D(10), (k, 1000, 500));
            env.AddState(r3, k, 1030, 470);

            var saved = await env.Prosuto.CalculateAndSaveAsync(r3.IdNaloga);
            var view = await env.Prosuto.GetAllStatesByIdNaloga(r3.IdNaloga);

            Eq(500, saved.Items.Single().PosStart);
            Eq(500, view.Items.Single().PosStart);
        }

        // 003 #4: ProsutoJednogPiva mora da koristi istu logiku starta kao CalculateAndSaveAsync.
        [Fact(Skip = SkipReason)]
        public async Task Nalaz4_prosuto_jednog_piva_uzima_u_obzir_dopunu()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 100);
            env.AddRestockSnapshot(r2, r1, a, add: 50, izmereno: 150, pos: 150);
            env.AddState(r2, a, 138, 140);   // vaga 12, pos 10 -> odstupanje -2

            var res = await env.Prosuto.CalculateAndSaveAsync(r2.IdNaloga);
            await env.Reports.RecalculateProsutoJednogPivaAsync(r2.IdNaloga);

            Eq(-2, res.TotalProsuto);
            Eq(2, env.StateFromDb(r2.IdNaloga, a.Id).ProsutoJednogPiva);
        }

        // 003 #6: brisanje dopune mora da preracuna dan.
        [Fact(Skip = SkipReason)]
        public async Task Nalaz6_brisanje_dopune_preracunava_total_prosuto()
        {
            using var env = new TestEnv();
            var k = env.AddBeer("K", "Kesa");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, k, 1000, 500);
            await env.States.AddQuantityBatchAsync(r2.IdNaloga,
                new List<AddMoreBeerQuantityDto> { new() { IdPiva = k.Id, Kolicina = 20 } });
            env.AddState(r2, k, 1030, 510);
            var before = await env.Prosuto.CalculateAndSaveAsync(r2.IdNaloga);
            Eq(-20, before.TotalProsuto);   // pos start 520: 10 - 30

            var restockId = (int)env.Ctx.Restocks.Single().Id;
            await env.Restocks.DeleteRestockByIdAsync(restockId);

            // bez dopune pos start je 500: pos 500-510 = -10, vaga 30 -> -40
            Eq(-40, env.ReportFromDb(r2.IdNaloga).TotalProsuto);
        }
    }
}
