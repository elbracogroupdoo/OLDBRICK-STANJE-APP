using OLDBRICK_STANJE_ARTIKALA_APP.DTOs.Beers;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Tests
{
    /// <summary>
    /// Karakterizacioni testovi: zakljucavaju trenutno (ispravno) ponasanje ProsutoService.CalculateAndSaveAsync.
    /// Konvencija: Odstupanje = PosPotrosnja - VagaPotrosnja; TotalProsuto je NETO zbir odstupanja
    /// (negativan kad se vise "istocilo" nego sto je kucano). Vidi tasks/003 i tasks/004.
    /// </summary>
    public class ProsutoCalculationTests
    {
        private static void Eq(float expected, float actual) => Assert.Equal(expected, actual, 2);

        [Fact]
        public async Task Bure_start_je_juce_potrosnja_je_start_minus_kraj()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 100);
            env.AddState(r2, a, 90, 85);

            var res = await env.Prosuto.CalculateAndSaveAsync(r2.IdNaloga);

            var item = res.Items.Single();
            Eq(100, item.VagaStart);
            Eq(90, item.VagaEnd);
            Eq(10, item.VagaPotrosnja);
            Eq(15, item.PosPotrosnja);
            Eq(5, item.Odstupanje);
            Eq(5, res.TotalProsuto);

            var report = env.ReportFromDb(r2.IdNaloga);
            Eq(5, report.TotalProsuto);
            Eq(10, report.TotalPotrosenoVaga);
            Eq(15, report.TotalPotrosenoProgram);
        }

        [Fact]
        public async Task Kesa_vaga_potrosnja_je_kraj_minus_start_a_pos_je_start_minus_kraj()
        {
            using var env = new TestEnv();
            var k = env.AddBeer("K", "Kesa");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, k, 1000, 500); // brojac raste
            env.AddState(r2, k, 1030, 480);

            var res = await env.Prosuto.CalculateAndSaveAsync(r2.IdNaloga);

            var item = res.Items.Single();
            Eq(30, item.VagaPotrosnja);
            Eq(20, item.PosPotrosnja);
            Eq(-10, item.Odstupanje);
            Eq(-10, res.TotalProsuto);
        }

        [Fact]
        public async Task Kafa_ulazi_u_stavke_ali_ne_u_ukupno_prosuto_i_potrosnju()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var f = env.AddBeer("F", "Kafa");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 100);
            env.AddState(r1, f, 50, 50);
            env.AddState(r2, a, 90, 90);  // odstupanje 0
            env.AddState(r2, f, 40, 45);  // vaga 10, pos 5 -> odstupanje -5 (ne racuna se u total)

            var res = await env.Prosuto.CalculateAndSaveAsync(r2.IdNaloga);

            Eq(-5, res.Items.Single(i => i.IdPiva == f.Id).Odstupanje);
            Eq(0, res.TotalProsuto);
            var report = env.ReportFromDb(r2.IdNaloga);
            Eq(10, report.TotalPotrosenoVaga);   // samo A
            Eq(10, report.TotalPotrosenoProgram);
        }

        [Fact]
        public async Task Total_prosuto_je_neto_zbir_pozitivna_i_negativna_odstupanja_se_ponistavaju()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var b = env.AddBeer("B", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 100);
            env.AddState(r1, b, 100, 100);
            env.AddState(r2, a, 90, 85);  // +5
            env.AddState(r2, b, 90, 95);  // -5

            var res = await env.Prosuto.CalculateAndSaveAsync(r2.IdNaloga);

            Eq(0, res.TotalProsuto);
        }

        [Fact]
        public async Task Bez_prethodnog_naloga_start_je_jednak_kraju_pa_nema_potrosnje()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            env.AddState(r1, a, 100, 100);

            var res = await env.Prosuto.CalculateAndSaveAsync(r1.IdNaloga);

            var item = res.Items.Single();
            Eq(0, item.VagaPotrosnja);
            Eq(0, item.PosPotrosnja);
            Eq(0, res.TotalProsuto);
        }

        [Fact]
        public async Task Novo_pivo_koje_nije_bilo_u_prethodnom_nalogu_nema_potrosnju()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var b = env.AddBeer("B", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 100);
            env.AddState(r2, a, 100, 100);
            env.AddState(r2, b, 80, 80); // B nema juce

            var res = await env.Prosuto.CalculateAndSaveAsync(r2.IdNaloga);

            var item = res.Items.Single(i => i.IdPiva == b.Id);
            Eq(80, item.VagaStart);
            Eq(0, item.VagaPotrosnja);
        }

        [Fact]
        public async Task Snapshot_dopune_za_danas_je_start_ispred_juce()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 100);
            env.AddRestockSnapshot(r2, r1, a, add: 50, izmereno: 150, pos: 150);
            env.AddState(r2, a, 140, 140);

            var res = await env.Prosuto.CalculateAndSaveAsync(r2.IdNaloga);

            var item = res.Items.Single();
            Eq(150, item.VagaStart);
            Eq(10, item.VagaPotrosnja);
            Eq(10, item.PosPotrosnja);
            Eq(0, res.TotalProsuto);
        }

        [Fact]
        public async Task Cleaning_snapshot_zamenjuje_start_vage_brojaca()
        {
            using var env = new TestEnv();
            var k = env.AddBeer("K", "Kesa");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, k, 1000, 500);
            env.AddCleaning(r2, k, brojacStart: 0);
            env.AddState(r2, k, 20, 480);

            var res = await env.Prosuto.CalculateAndSaveAsync(r2.IdNaloga);

            var item = res.Items.Single();
            Eq(0, item.VagaStart);
            Eq(20, item.VagaPotrosnja);
            Eq(20, item.PosPotrosnja);
            Eq(0, res.TotalProsuto);
        }

        [Fact]
        public async Task Popis_dan_pre_je_baseline_i_za_kesu_vazi_rucno_uneti_pos_a_ne_TAB3()
        {
            using var env = new TestEnv();
            var k = env.AddBeer("K", "Kesa");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, k, 1000, 480);              // TAB3 POS = 480
            env.AddReset(TestEnv.D(10), (k, 1000, 500)); // popis: POS ručno 500
            env.AddState(r2, k, 1030, 470);

            var res = await env.Prosuto.CalculateAndSaveAsync(r2.IdNaloga);

            var item = res.Items.Single();
            Eq(500, item.PosStart);
            Eq(30, item.PosPotrosnja);
            Eq(30, item.VagaPotrosnja);
            Eq(0, res.TotalProsuto);
        }

        [Fact]
        public async Task Kesa_sa_dve_tocilice_start_je_zbir_juce_po_tocilicama()
        {
            using var env = new TestEnv();
            var k = env.AddBeer("K", "Kesa", tocilica: 2);
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, k, 150, 500);
            env.AddTaps(r1, k, 100, 50);
            env.AddState(r2, k, 180, 470);
            env.AddTaps(r2, k, 110, 70);

            var res = await env.Prosuto.CalculateAndSaveAsync(r2.IdNaloga);

            var item = res.Items.Single();
            Eq(150, item.VagaStart);
            Eq(30, item.VagaPotrosnja);
            Eq(30, item.PosPotrosnja);
            Eq(0, res.TotalProsuto);

            var view = await env.Prosuto.GetAllStatesByIdNaloga(r2.IdNaloga);
            var taps = view.Items.Single().Tocilice;
            Assert.Equal(2, taps.Count);
            Eq(100, taps[0].Start!.Value);
            Eq(110, taps[0].End!.Value);
            Eq(50, taps[1].Start!.Value);
            Eq(70, taps[1].End!.Value);
        }

        [Fact]
        public async Task Smanjenje_tocilica_2_na_1_start_je_juce_tocilice_1_kraj_je_uneti_brojac()
        {
            using var env = new TestEnv();
            var k = env.AddBeer("K", "Kesa", tocilica: 1); // danas samo jedna
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, k, 150, 500);
            env.AddTaps(r1, k, 100, 50);                   // juce su bile dve
            env.AddState(r2, k, 110, 490);                 // kuca se brojac preostale tocilice

            var res = await env.Prosuto.CalculateAndSaveAsync(r2.IdNaloga);

            var item = res.Items.Single();
            Eq(100, item.VagaStart);
            Eq(10, item.VagaPotrosnja);
            Eq(10, item.PosPotrosnja);
            Eq(0, res.TotalProsuto);
        }

        [Fact]
        public async Task Nepoznat_tip_merenja_baca_gresku()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bureee");
            var r1 = env.AddReport(TestEnv.D(10));
            env.AddState(r1, a, 100, 100);

            var ex = await Assert.ThrowsAsync<ArgumentException>(() => env.Prosuto.CalculateAndSaveAsync(r1.IdNaloga));
            Assert.Contains("Nepoznat tip merenja", ex.Message);
        }

        [Fact]
        public async Task Izmena_stanja_preracunava_dan_a_prosuto_jednog_piva_je_pozitivno_kad_je_total_negativan()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 100);
            env.AddState(r2, a, 90, 90);

            var res = await env.States.UpdateStatesAndRecalculateAsync(r2.IdNaloga,
                new List<UpdateDailyBeerStateDto> { new() { IdPiva = a.Id, Izmereno = 80 } });

            Eq(-10, res.TotalProsuto);                                   // vaga 20, pos 10
            Eq(20, env.ReportFromDb(r2.IdNaloga).TotalPotrosenoVaga);
            Eq(10, env.StateFromDb(r2.IdNaloga, a.Id).ProsutoJednogPiva); // apsolutna vrednost
        }
    }
}
