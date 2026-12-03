using OLDBRICK_STANJE_ARTIKALA_APP.Entities;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Tests
{
    /// <summary>
    /// Analitika. Najvaznije su PARITY testovi: masovni racun u AnalyticsService mora da daje iste brojeve
    /// po pivu kao dnevni racun (ProsutoService.CalculateAndSaveAsync) u svakom scenariju.
    /// </summary>
    public class AnalyticsTests
    {
        private static void Eq(float expected, float actual) => Assert.Equal(expected, actual, 2);

        private static async Task AssertParityAsync(TestEnv env, DailyReport report)
        {
            var canonical = await env.Prosuto.CalculateAndSaveAsync(report.IdNaloga);
            var daily = await env.Analytics.GetDailyConsumptionAsync(report.Datum, report.Datum);

            Assert.Equal(canonical.Items.Count, daily.Rows.Count);
            foreach (var item in canonical.Items)
            {
                var row = daily.Rows.Single(r => r.IdPiva == item.IdPiva);
                Eq(item.VagaPotrosnja, row.Vaga);
                Eq(item.PosPotrosnja, row.Pos);
                Eq(item.Odstupanje, row.Odstupanje);
            }
        }

        // ---------- Parity ----------

        [Fact]
        public async Task Parity_bure()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 100);
            env.AddState(r2, a, 90, 85);
            await AssertParityAsync(env, r2);
        }

        [Fact]
        public async Task Parity_kesa()
        {
            using var env = new TestEnv();
            var k = env.AddBeer("K", "Kesa");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, k, 1000, 500);
            env.AddState(r2, k, 1030, 480);
            await AssertParityAsync(env, r2);
        }

        [Fact]
        public async Task Parity_bure_kesa_i_kafa_zajedno()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var k = env.AddBeer("K", "Kesa");
            var f = env.AddBeer("F", "Kafa");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 100); env.AddState(r1, k, 1000, 500); env.AddState(r1, f, 50, 50);
            env.AddState(r2, a, 88, 90);   env.AddState(r2, k, 1030, 480); env.AddState(r2, f, 40, 45);
            await AssertParityAsync(env, r2);
        }

        [Fact]
        public async Task Parity_snapshot_dopune()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 100);
            env.AddRestockSnapshot(r2, r1, a, add: 50, izmereno: 150, pos: 150);
            env.AddState(r2, a, 138, 140);
            await AssertParityAsync(env, r2);
        }

        [Fact]
        public async Task Parity_ciscenje()
        {
            using var env = new TestEnv();
            var k = env.AddBeer("K", "Kesa");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, k, 1000, 500);
            env.AddCleaning(r2, k, 0);
            env.AddState(r2, k, 20, 480);
            await AssertParityAsync(env, r2);
        }

        [Fact]
        public async Task Parity_popis_dan_pre()
        {
            using var env = new TestEnv();
            var k = env.AddBeer("K", "Kesa");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, k, 1000, 480);
            env.AddReset(TestEnv.D(10), (k, 1000, 500));
            env.AddState(r2, k, 1030, 470);
            await AssertParityAsync(env, r2);
        }

        [Fact]
        public async Task Parity_popis_pa_rupa_u_datumima()
        {
            using var env = new TestEnv();
            var k = env.AddBeer("K", "Kesa");
            var a = env.AddBeer("A", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r3 = env.AddReport(TestEnv.D(12));
            env.AddState(r1, k, 1000, 480); env.AddState(r1, a, 100, 95);
            env.AddReset(TestEnv.D(10), (k, 1000, 500), (a, 100, 100));
            env.AddState(r3, k, 1030, 470); env.AddState(r3, a, 90, 90);
            await AssertParityAsync(env, r3);
        }

        [Fact]
        public async Task Parity_popis_ranije_a_nalog_izmedju_postoji()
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
            await AssertParityAsync(env, r2);
            await AssertParityAsync(env, r3);
        }

        [Fact]
        public async Task Parity_pivo_nema_juce_ali_postoji_u_starijem_popisu()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var b = env.AddBeer("B", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            var r3 = env.AddReport(TestEnv.D(12));
            env.AddState(r1, a, 100, 100); env.AddState(r1, b, 80, 80);
            env.AddReset(TestEnv.D(10), (a, 100, 100), (b, 80, 80));
            env.AddState(r2, a, 95, 95);                              // B nema stanje 11.
            env.AddState(r3, a, 90, 90); env.AddState(r3, b, 70, 72); // B se vraca 12.
            await AssertParityAsync(env, r3);
        }

        [Fact]
        public async Task Parity_kesa_dve_tocilice()
        {
            using var env = new TestEnv();
            var k = env.AddBeer("K", "Kesa", tocilica: 2);
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, k, 150, 500); env.AddTaps(r1, k, 100, 50);
            env.AddState(r2, k, 180, 470); env.AddTaps(r2, k, 110, 70);
            await AssertParityAsync(env, r2);
        }

        [Fact]
        public async Task Parity_kesa_smanjenje_tocilica_2_na_1()
        {
            using var env = new TestEnv();
            var k = env.AddBeer("K", "Kesa", tocilica: 1);
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, k, 150, 500); env.AddTaps(r1, k, 100, 50);
            env.AddState(r2, k, 110, 490);
            await AssertParityAsync(env, r2);
        }

        [Fact]
        public async Task Parity_kesa_ciscenje_na_drugoj_tocilici()
        {
            using var env = new TestEnv();
            var k = env.AddBeer("K", "Kesa", tocilica: 2);
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, k, 150, 500); env.AddTaps(r1, k, 100, 50);
            env.AddCleaning(r2, k, 0, tocilica: 2);
            env.AddState(r2, k, 130, 470); env.AddTaps(r2, k, 110, 20);
            await AssertParityAsync(env, r2);
        }

        [Fact]
        public async Task Parity_novo_pivo_bez_prethodnog_i_prvi_nalog()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var b = env.AddBeer("B", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 100);
            env.AddState(r2, a, 90, 90); env.AddState(r2, b, 80, 80);
            await AssertParityAsync(env, r1);
            await AssertParityAsync(env, r2);
        }

        // ---------- Opseg, rang lista, kafa ----------

        [Fact]
        public async Task Opseg_zbir_dana_je_isti_kao_zbir_TAB2_totala()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var f = env.AddBeer("F", "Kafa");
            var reports = new[] { env.AddReport(TestEnv.D(10)), env.AddReport(TestEnv.D(11)),
                                  env.AddReport(TestEnv.D(12)), env.AddReport(TestEnv.D(13)) };
            float[] vaga = { 100, 92, 80, 71 }, pos = { 100, 88, 70, 65 }, kv = { 50, 45, 40, 30 }, kp = { 50, 44, 38, 29 };
            for (int i = 0; i < reports.Length; i++)
            {
                env.AddState(reports[i], a, vaga[i], pos[i]);
                env.AddState(reports[i], f, kv[i], kp[i]);
            }

            foreach (var r in reports) await env.Prosuto.CalculateAndSaveAsync(r.IdNaloga);

            env.Ctx.ChangeTracker.Clear();
            var tab2 = env.Ctx.DailyReports.ToList();
            var summary = await env.Analytics.GetSummaryAsync(TestEnv.D(10), TestEnv.D(13), null, null);

            Eq(tab2.Sum(r => r.TotalPotrosenoVaga), summary.Current.VagaPotrosnja);
            Eq(tab2.Sum(r => r.TotalPotrosenoProgram), summary.Current.PosPotrosnja);
            Eq(tab2.Sum(r => r.TotalProsuto), summary.Current.Odstupanje);
            Assert.Equal(4, summary.Current.Dana);
        }

        [Fact]
        public async Task Rang_lista_je_po_vagi_a_kafa_je_odvojena()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var b = env.AddBeer("B", "Bure");
            var f = env.AddBeer("F", "Kafa");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 100); env.AddState(r1, b, 100, 100); env.AddState(r1, f, 50, 50);
            env.AddState(r2, a, 95, 94);   env.AddState(r2, b, 70, 72);   env.AddState(r2, f, 40, 46);

            var res = await env.Analytics.GetBeersAsync(TestEnv.D(11), TestEnv.D(11));

            Assert.Equal(new[] { "B", "A" }, res.Beers.Select(x => x.NazivPiva).ToArray());   // B: 30, A: 5
            Eq(30, res.Beers[0].VagaPotrosnja);
            Eq(28, res.Beers[0].PosPotrosnja);
            Eq(-2, res.Beers[0].Odstupanje);
            Assert.Equal("L", res.Beers[0].Jedinica);

            var kafa = Assert.Single(res.Kafa);
            Eq(10, kafa.VagaPotrosnja);
            Eq(4, kafa.PosPotrosnja);
            Assert.Equal("g", kafa.Jedinica);
        }

        [Fact]
        public async Task Nepoznat_tip_merenja_se_preskace_umesto_da_rusi_analitiku()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var x = env.AddBeer("X", "Bureee");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 100); env.AddState(r1, x, 10, 10);
            env.AddState(r2, a, 90, 90);   env.AddState(r2, x, 5, 5);

            var res = await env.Analytics.GetBeersAsync(TestEnv.D(11), TestEnv.D(11));

            Assert.Single(res.Beers);
            Assert.Equal("A", res.Beers[0].NazivPiva);
        }

        [Fact]
        public async Task Prvi_dan_opsega_koristi_prethodni_nalog_van_opsega_kao_start()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 100);
            env.AddState(r2, a, 90, 85);

            var res = await env.Analytics.GetBeersAsync(TestEnv.D(11), TestEnv.D(11));   // opseg pocinje 11.

            Eq(10, res.Beers.Single().VagaPotrosnja);   // start je kraj dana 10.
        }

        // ---------- Periodi po popisima ----------

        [Fact]
        public async Task Periodi_po_popisima_granice_i_tekuci_period()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            for (int d = 10; d <= 15; d++) env.AddState(env.AddReport(TestEnv.D(d)), a, 100, 100);
            env.AddReset(TestEnv.D(12), (a, 100, 100));
            env.AddReset(TestEnv.D(14), (a, 100, 100));

            var p = await env.Analytics.GetInventoryPeriodsAsync();

            Assert.Equal(3, p.Count);
            Assert.Equal((TestEnv.D(10), TestEnv.D(12)), (p[0].From, p[0].To));   // dan popisa pripada periodu koji zavrsava
            Assert.Equal(TestEnv.D(12), p[0].PopisDatum);
            Assert.Equal((TestEnv.D(13), TestEnv.D(14)), (p[1].From, p[1].To));
            Assert.Equal((TestEnv.D(15), TestEnv.D(15)), (p[2].From, p[2].To));
            Assert.True(p[2].IsCurrent);
            Assert.Null(p[2].PopisDatum);
            Assert.Equal(new[] { 1, 2, 3 }, p.Select(x => x.Index).ToArray());
            Assert.Equal(new[] { 3, 2, 1 }, p.Select(x => x.ReportCount).ToArray());
        }

        [Fact]
        public async Task Periodi_bez_popisa_je_jedan_tekuci_period()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            env.AddState(env.AddReport(TestEnv.D(10)), a, 100, 100);
            env.AddState(env.AddReport(TestEnv.D(11)), a, 90, 90);

            var p = await env.Analytics.GetInventoryPeriodsAsync();

            var only = Assert.Single(p);
            Assert.True(only.IsCurrent);
            Assert.Equal((TestEnv.D(10), TestEnv.D(11)), (only.From, only.To));
        }

        [Fact]
        public async Task Periodi_popis_na_poslednji_dan_nema_tekuceg_perioda()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            env.AddState(env.AddReport(TestEnv.D(10)), a, 100, 100);
            env.AddState(env.AddReport(TestEnv.D(11)), a, 90, 90);
            env.AddReset(TestEnv.D(11), (a, 90, 90));

            var p = await env.Analytics.GetInventoryPeriodsAsync();

            var only = Assert.Single(p);
            Assert.False(only.IsCurrent);
            Assert.Equal(TestEnv.D(11), only.PopisDatum);
        }

        [Fact]
        public async Task Bez_naloga_nema_perioda()
        {
            using var env = new TestEnv();
            Assert.Empty(await env.Analytics.GetInventoryPeriodsAsync());
        }

        // ---------- Kartice, poredjenje, trend ----------

        [Fact]
        public async Task Summary_poredi_sa_prethodnim_periodom_iste_duzine()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            // dani 10..15; potrosnja po danu: 11:10, 12:10, 13:20, 14:20, 15:20 (vaga i POS jednake)
            float[] stanje = { 200, 190, 180, 160, 140, 120 };
            for (int i = 0; i < stanje.Length; i++)
                env.AddState(env.AddReport(TestEnv.D(10 + i)), a, stanje[i], stanje[i]);

            var s = await env.Analytics.GetSummaryAsync(TestEnv.D(13), TestEnv.D(15), null, null);

            Eq(60, s.Current.VagaPotrosnja);                 // 20 + 20 + 20
            Assert.Equal((TestEnv.D(10), TestEnv.D(12)), (s.Previous.From, s.Previous.To));
            Eq(20, s.Previous.VagaPotrosnja);                // 0 (prvi dan) + 10 + 10
            Eq(200, s.Promena.VagaPct!.Value);               // (60 - 20) / 20
        }

        [Fact]
        public async Task Summary_procenat_poredi_prosek_po_danu_kad_periodi_imaju_razlicit_broj_dana()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            // potrosnja po danu: 11:10, 12:10, 13:10, 14:20, 15:20
            float[] stanje = { 200, 190, 180, 170, 150, 130 };
            for (int i = 0; i < stanje.Length; i++)
                env.AddState(env.AddReport(TestEnv.D(10 + i)), a, stanje[i], stanje[i]);

            // tekuci: 2 dana, ukupno 40 (20 po danu); prethodni: 3 dana, ukupno 30 (10 po danu)
            var s = await env.Analytics.GetSummaryAsync(TestEnv.D(14), TestEnv.D(15), TestEnv.D(11), TestEnv.D(13));

            Eq(40, s.Current.VagaPotrosnja);
            Eq(30, s.Previous.VagaPotrosnja);
            Eq(100, s.Promena.VagaPct!.Value);   // 20/dan naspram 10/dan, a ne 40 naspram 30
        }

        [Fact]
        public async Task Summary_sa_zadatim_periodom_za_poredjenje_i_bez_podataka()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            env.AddState(env.AddReport(TestEnv.D(10)), a, 100, 100);
            env.AddState(env.AddReport(TestEnv.D(11)), a, 90, 90);

            var s = await env.Analytics.GetSummaryAsync(TestEnv.D(11), TestEnv.D(11), TestEnv.D(1), TestEnv.D(2));

            Eq(10, s.Current.VagaPotrosnja);
            Eq(0, s.Previous.VagaPotrosnja);
            Assert.Null(s.Promena.VagaPct);                  // nema prethodne vrednosti za procenat
        }

        [Fact]
        public async Task Summary_otpis_je_zbir_kante()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 100);
            env.AddState(r2, a, 90, 90);
            r1.IzmerenoProsuto = 1.5f; r2.IzmerenoProsuto = 2f;
            await env.Ctx.SaveChangesAsync();

            var s = await env.Analytics.GetSummaryAsync(TestEnv.D(10), TestEnv.D(11), null, null);

            Eq(3.5f, s.Current.Otpis);
        }

        [Fact]
        public async Task Trend_po_danu_nedelji_i_mesecu()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            // 10.1.2025 je petak: 10, 11, 12 (pet, sub, ned) = ista nedelja; 13 (pon) = sledeca
            float[] stanje = { 100, 90, 80, 70 };
            for (int i = 0; i < stanje.Length; i++)
                env.AddState(env.AddReport(TestEnv.D(10 + i)), a, stanje[i], stanje[i]);

            var day = await env.Analytics.GetTrendAsync(TestEnv.D(10), TestEnv.D(13), "day");
            var week = await env.Analytics.GetTrendAsync(TestEnv.D(10), TestEnv.D(13), "week");
            var month = await env.Analytics.GetTrendAsync(TestEnv.D(10), TestEnv.D(13), "month");

            Assert.Equal(4, day.Points.Count);
            Assert.Equal(2, week.Points.Count);
            Assert.Equal(TestEnv.D(6), week.Points[0].Od);   // ponedeljak
            Assert.Equal(3, week.Points[0].Dana);
            Eq(20, week.Points[0].Vaga);                     // 0 + 10 + 10
            Eq(10, week.Points[1].Vaga);
            var m = Assert.Single(month.Points);
            Assert.Equal("2025-01", m.Label);
            Eq(30, m.Vaga);
        }

        [Fact]
        public async Task Trend_nepoznat_bucket_baca_gresku()
        {
            using var env = new TestEnv();
            await Assert.ThrowsAsync<ArgumentException>(() =>
                env.Analytics.GetTrendAsync(TestEnv.D(10), TestEnv.D(11), "year"));
        }

        [Fact]
        public async Task From_posle_to_baca_gresku()
        {
            using var env = new TestEnv();
            await Assert.ThrowsAsync<ArgumentException>(() =>
                env.Analytics.GetDailyConsumptionAsync(TestEnv.D(12), TestEnv.D(10)));
        }

        // ---------- Razlika na popisu ----------

        [Fact]
        public async Task Razlika_na_popisu_je_pos_snapshot_minus_stanje_u_programu()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var k = env.AddBeer("K", "Kesa");
            var r1 = env.AddReport(TestEnv.D(10));
            env.AddState(r1, a, 100, 95);
            env.AddState(r1, k, 1000, 480);
            env.AddReset(TestEnv.D(10), (a, 100, 100), (k, 1000, 500));

            var diff = await env.Analytics.GetInventoryDifferencesAsync(TestEnv.D(10));

            var da = diff.Single(d => d.IdPiva == a.Id);
            Eq(5, da.Razlika!.Value);        // popis: 100, program: 95
            var dk = diff.Single(d => d.IdPiva == k.Id);
            Eq(20, dk.Razlika!.Value);       // rucno uneti POS 500, program 480
            Eq(480, dk.StanjeUProgramu!.Value);
        }

        [Fact]
        public async Task Razlika_na_popisu_za_datum_bez_popisa_baca_gresku()
        {
            using var env = new TestEnv();
            await Assert.ThrowsAsync<ArgumentException>(() =>
                env.Analytics.GetInventoryDifferencesAsync(TestEnv.D(10)));
        }
    }
}
