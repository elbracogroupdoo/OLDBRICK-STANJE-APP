using OLDBRICK_STANJE_ARTIKALA_APP.DTOs.Beers;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Tests
{
    /// <summary>
    /// Task 033 (audit 003 #2): kopija dopune (DailyRestockSnapshot) pamti juce u trenutku dopune.
    /// Kad se juce kasnije ispravi, kopija mora da prati ispravku (start = novo juce + dopuna).
    /// </summary>
    public class RestockSnapshotRebaseTests
    {
        private static void Eq(float expected, float actual) => Assert.Equal(expected, actual, 2);

        private static List<UpdateDailyBeerStateDto> Update(int idPiva, float? izmereno = null, float? pos = null)
            => new() { new UpdateDailyBeerStateDto { IdPiva = idPiva, Izmereno = izmereno, StanjeUProgramu = pos } };

        private static List<AddMoreBeerQuantityDto> Add(int idPiva, float kolicina)
            => new() { new AddMoreBeerQuantityDto { IdPiva = idPiva, Kolicina = kolicina } };

        // Slucaj sa produkcije (Paulaner svetli, 17/18.12.2026): 17. je upisano 70.9 umesto 69.9,
        // 18. je uneta dopuna DRUGOG piva (kopija za Paulaner = 70.9, dodato 0), pa je 17. ispravljen.
        // 18. je ostao start 70.9 i odstupanje -1.70 umesto -0.70.
        [Fact]
        public async Task Ispravka_juce_posle_dopune_drugog_piva_menja_start_danas()
        {
            using var env = new TestEnv();
            var paulaner = env.AddBeer("Paulaner svetli", "Bure");
            var drugo = env.AddBeer("Drugo", "Bure");
            var r17 = env.AddReport(TestEnv.D(17));
            var r18 = env.AddReport(TestEnv.D(18));
            env.AddState(r17, paulaner, 70.9f, 74.3f);   // greska pri unosu
            env.AddState(r17, drugo, 20, 20);

            await env.States.AddQuantityBatchAsync(r18.IdNaloga, Add(drugo.Id, 30));
            env.AddState(r18, paulaner, 60.5f, 65.6f);
            env.AddState(r18, drugo, 45, 45);

            await env.States.UpdateStatesAndRecalculateAsync(r17.IdNaloga, Update(paulaner.Id, izmereno: 69.9f));

            env.Ctx.ChangeTracker.Clear();
            var snap = env.Ctx.DailyRestockSnapshots.Single(s => s.IdNaloga == r18.IdNaloga && s.IdPiva == paulaner.Id);
            Eq(69.9f, snap.IzmerenoSnapshot);
            Eq(74.3f, snap.PosSnapshot);
            Eq(0, snap.AddedQuantity);

            var res = await env.Prosuto.CalculateAndSaveAsync(r18.IdNaloga);
            var p = res.Items.Single(i => i.IdPiva == paulaner.Id);
            Eq(69.9f, p.VagaStart);
            Eq(-0.7f, p.Odstupanje);

            // prikaz "prethodni dan" u formi 18. takodje cita kopiju
            var dayBefore = await env.Reports.GetDayBeforeStates(r18.IdNaloga);
            Eq(69.9f, dayBefore.Single(x => x.IdPiva == paulaner.Id).PrevVaga ?? -1);

            // drugo pivo (stvarno dopunjeno) i dalje ima start = juce + dopuna
            var d = env.Ctx.DailyRestockSnapshots.Single(s => s.IdNaloga == r18.IdNaloga && s.IdPiva == drugo.Id);
            Eq(50, d.IzmerenoSnapshot);
            Eq(50, d.PosSnapshot);
        }

        [Fact]
        public async Task Bure_dopunjeno_pivo_start_je_ispravljeno_juce_plus_dopuna()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 100);
            await env.States.AddQuantityBatchAsync(r2.IdNaloga, Add(a.Id, 50)); // 150/150
            await env.States.AddQuantityBatchAsync(r2.IdNaloga, Add(a.Id, 10)); // 160/160
            env.AddState(r2, a, 130, 130);

            await env.States.UpdateStatesAndRecalculateAsync(r1.IdNaloga, Update(a.Id, izmereno: 95, pos: 98));

            env.Ctx.ChangeTracker.Clear();
            var snap = env.Ctx.DailyRestockSnapshots.Single(s => s.IdNaloga == r2.IdNaloga);
            Eq(155, snap.IzmerenoSnapshot);
            Eq(158, snap.PosSnapshot);
            Eq(60, snap.AddedQuantity);
            Eq(3, env.ReportFromDb(r2.IdNaloga).TotalProsuto); // POS 28 - vaga 25
        }

        [Fact]
        public async Task Kesa_dopuna_ide_samo_na_pos()
        {
            using var env = new TestEnv();
            var k = env.AddBeer("K", "Kesa");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, k, 1000, 40);
            await env.States.AddQuantityBatchAsync(r2.IdNaloga, Add(k.Id, 20)); // brojac 1000, POS 60
            env.AddState(r2, k, 1010, 50);

            await env.States.UpdateStatesAndRecalculateAsync(r1.IdNaloga, Update(k.Id, izmereno: 990, pos: 45));

            env.Ctx.ChangeTracker.Clear();
            var snap = env.Ctx.DailyRestockSnapshots.Single(s => s.IdNaloga == r2.IdNaloga);
            Eq(990, snap.IzmerenoSnapshot);
            Eq(65, snap.PosSnapshot);
        }

        [Fact]
        public async Task Popis_na_izvornom_danu_kopija_ostaje_iz_popisa()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 100);
            env.AddReset(TestEnv.D(10), (a, 100, 100));
            await env.States.AddQuantityBatchAsync(r2.IdNaloga, Add(a.Id, 50)); // iz popisa: 150/150
            env.AddState(r2, a, 140, 140);

            await env.States.UpdateStatesAndRecalculateAsync(r1.IdNaloga, Update(a.Id, izmereno: 95));

            env.Ctx.ChangeTracker.Clear();
            var snap = env.Ctx.DailyRestockSnapshots.Single(s => s.IdNaloga == r2.IdNaloga);
            Eq(150, snap.IzmerenoSnapshot);
            Eq(150, snap.PosSnapshot);
        }

        [Fact]
        public async Task Kopija_dopune_dva_dana_kasnije_prati_kopiju_stanja()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var b = env.AddBeer("B", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            var r3 = env.AddReport(TestEnv.D(12));
            env.AddState(r1, a, 100, 100);
            env.AddState(r1, b, 10, 10);
            // 11. A nije uneto -> kopija 100/100
            await env.States.UpsertForReportAsync(r2.IdNaloga, new List<UpsertDailyBeerStateDto>
            {
                new() { BeerId = b.Id, Izmereno = 10, StanjeUProgramu = 10 }
            });
            // 12. dopuna B -> kopija za A = 100/100 (iz 11.)
            await env.States.AddQuantityBatchAsync(r3.IdNaloga, Add(b.Id, 30));
            env.AddState(r3, a, 90, 90);

            await env.States.UpdateStatesAndRecalculateAsync(r1.IdNaloga, Update(a.Id, izmereno: 95));

            Eq(95, env.StateFromDb(r2.IdNaloga, a.Id).Izmereno);
            env.Ctx.ChangeTracker.Clear();
            var snap = env.Ctx.DailyRestockSnapshots.Single(s => s.IdNaloga == r3.IdNaloga && s.IdPiva == a.Id);
            Eq(95, snap.IzmerenoSnapshot);
            Eq(100, snap.PosSnapshot);
            Eq(5, env.ReportFromDb(r3.IdNaloga).TotalProsuto); // POS 10 - vaga 5
        }
    }
}
