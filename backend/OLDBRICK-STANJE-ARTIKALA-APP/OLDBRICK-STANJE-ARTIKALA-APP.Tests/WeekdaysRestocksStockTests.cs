namespace OLDBRICK_STANJE_ARTIKALA_APP.Tests
{
    /// <summary>Task 020: dani u nedelji, dopune i zaliha ("dovoljno za jos X dana").</summary>
    public class WeekdaysRestocksStockTests
    {
        private static void Eq(float expected, float? actual) => Assert.Equal(expected, actual!.Value, 2);

        // ---------- Dani u nedelji ----------

        [Fact]
        public async Task Dani_u_nedelji_prosek_po_danu()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            // 2025: 10.1. petak. Dani 10..17: pet (start), sub, ned, pon, uto, sre, cet, pet
            float[] stanje = { 500, 470, 440, 430, 420, 410, 400, 360 };
            for (int i = 0; i < stanje.Length; i++)
                env.AddState(env.AddReport(TestEnv.D(10 + i)), a, stanje[i], stanje[i]);

            var w = await env.Analytics.GetWeekdaysAsync(TestEnv.D(10), TestEnv.D(17));

            Assert.Equal(7, w.Days.Count);
            Assert.Equal("Ponedeljak", w.Days[0].Naziv);
            Eq(10, w.Days[0].ProsekVaga);                    // pon 13.
            Eq(30, w.Days[5].ProsekVaga);                    // sub 11.
            var pet = w.Days[4];
            Assert.Equal(1, pet.Dana);                        // 10. je prvi nalog (nema od cega) -> samo 17.
            Eq(40, pet.ProsekVaga);
            Assert.Equal(0, w.Iskljuceno);                    // prvi nalog se ne broji kao iskljucen
        }

        [Fact]
        public async Task Dani_u_nedelji_bez_sumnjivog_dana_i_dana_posle_njega()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            // 13.(pon) 100, 14.(uto) isto (bez promene), 15.(sre) nosi 2 dana, 16.(cet) normalan
            float[] stanje = { 100, 100, 80, 70 };
            for (int i = 0; i < stanje.Length; i++)
                env.AddState(env.AddReport(TestEnv.D(13 + i)), a, stanje[i], stanje[i]);
            var before = env.AddReport(TestEnv.D(12));
            env.AddState(before, a, 110, 110);

            var w = await env.Analytics.GetWeekdaysAsync(TestEnv.D(13), TestEnv.D(16));

            Assert.Equal(2, w.Iskljuceno);
            Assert.Equal(0, w.Days[1].Dana);                  // utorak iskljucen
            Assert.Null(w.Days[1].ProsekVaga);
            Assert.Equal(0, w.Days[2].Dana);                  // sreda iskljucena (dupla potrosnja)
            Eq(10, w.Days[0].ProsekVaga);                     // pon
            Eq(10, w.Days[3].ProsekVaga);                     // cet
        }

        [Fact]
        public async Task Dani_u_nedelji_ne_racunaju_kafu()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var f = env.AddBeer("F", "Kafa");
            var r1 = env.AddReport(TestEnv.D(12));
            var r2 = env.AddReport(TestEnv.D(13));
            env.AddState(r1, a, 100, 100); env.AddState(r1, f, 1000, 1000);
            env.AddState(r2, a, 90, 90);   env.AddState(r2, f, 800, 800);

            var w = await env.Analytics.GetWeekdaysAsync(TestEnv.D(13), TestEnv.D(13));

            Eq(10, w.Days[0].ProsekVaga);
        }

        // ---------- Dopune ----------

        [Fact]
        public async Task Dopune_broj_ukupno_prosek_i_razmak()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("Kozel", "Bure");
            var k = env.AddBeer("Tuborg", "Kesa");
            var f = env.AddBeer("Kafa", "Kafa");
            var r10 = env.AddReport(TestEnv.D(10));
            var r15 = env.AddReport(TestEnv.D(15));
            var r22 = env.AddReport(TestEnv.D(22));
            var r30 = env.AddReport(TestEnv.D(30));
            env.AddRestock(r10, a, 30); env.AddRestock(r15, a, 30); env.AddRestock(r22, a, 60);
            env.AddRestock(r10, k, 50); env.AddRestock(r10, k, 50);   // dve dopune istog dana
            env.AddRestock(r15, f, 8000);
            env.AddRestock(r30, a, 30);                                 // van perioda

            var res = await env.Analytics.GetRestocksAsync(TestEnv.D(10), TestEnv.D(25));

            Assert.Equal(new[] { "Kozel", "Tuborg", "Kafa" }, res.Items.Select(x => x.NazivPiva).ToArray());
            var kozel = res.Items[0];
            Assert.Equal(3, kozel.BrojDopuna);
            Eq(120, kozel.Ukupno);
            Eq(40, kozel.Prosek);
            Eq(6, kozel.ProsekDanaIzmedju);                    // 10 -> 22 = 12 dana / 2 razmaka
            Assert.Equal(TestEnv.D(22), kozel.Poslednja);

            var tuborg = res.Items[1];
            Assert.Equal(2, tuborg.BrojDopuna);
            Assert.Null(tuborg.ProsekDanaIzmedju);              // samo jedan dan
            Assert.Equal("g", res.Items[2].Jedinica);
        }

        // ---------- Zaliha ----------

        [Fact]
        public async Task Zaliha_bure_po_vagi_kesa_po_programu()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("Paulaner", "Bure");
            var k = env.AddBeer("Tuborg", "Kesa");
            // 4 dana: bure -10 L/dan, kesa brojac +12, POS -10/dan
            for (int i = 0; i < 4; i++)
            {
                var r = env.AddReport(TestEnv.D(10 + i));
                env.AddState(r, a, 70 - 10 * i, 70 - 10 * i);
                env.AddState(r, k, 1000 + 12 * i, 80 - 10 * i);
            }

            var s = await env.Analytics.GetStockAsync();

            Assert.Equal(TestEnv.D(13), s.DatumStanja);
            var p = s.Items.Single(x => x.NazivPiva == "Paulaner");
            Eq(40, p.Stanje);
            Eq(10, p.ProsekDnevno);
            Eq(4, p.DovoljnoZaDana);
            Assert.Equal(3, p.DanaUProseku);                    // prvi nalog nema od cega

            var t = s.Items.Single(x => x.NazivPiva == "Tuborg");
            Eq(50, t.Stanje);                                   // PROGRAM, ne brojac
            Eq(10, t.ProsekDnevno);                             // POS prodato, ne brojac
            Eq(5, t.DovoljnoZaDana);

            Assert.Equal(new[] { "Paulaner", "Tuborg" }, s.Items.Select(x => x.NazivPiva).ToArray());   // najkrace prvo
        }

        [Fact]
        public async Task Zaliha_samo_poslednjih_30_dana_bez_sumnjivih_i_neaktivnih()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var x = env.AddBeer("X", "Bure", active: false);
            // 1.-3.: stari period sa velikom potrosnjom (van prozora od 30 dana do 3.2.)
            var d = new DateOnly(2025, 1, 1);
            float v = 1000;
            void Day(DateOnly date, float vaga) { var r = env.AddReport(date); env.AddState(r, a, vaga, vaga); env.AddState(r, x, 50, 50); }
            Day(d, v); Day(d.AddDays(1), v -= 100); Day(d.AddDays(2), v -= 100);
            // 1.2.-4.2.: 5 L/dan; 2.2. bez promene -> 3.2. nosi dupla potrosnju (oba van proseka)
            Day(new DateOnly(2025, 2, 1), v -= 5);
            Day(new DateOnly(2025, 2, 2), v);          // bez promene (iskljucen)
            Day(new DateOnly(2025, 2, 3), v -= 10);    // nosi dva dana (iskljucen)
            Day(new DateOnly(2025, 2, 4), v -= 5);

            var s = await env.Analytics.GetStockAsync();

            var item = Assert.Single(s.Items);                  // X je neaktivan
            Eq(5, item.ProsekDnevno);                            // 1.2. i 4.2.: 5 + 5 / 2
            Assert.Equal(2, item.DanaUProseku);
            Assert.Equal(2, s.Iskljuceno);
            Assert.Equal(new DateOnly(2025, 1, 6), s.From);
        }

        [Fact]
        public async Task Zaliha_bez_potrosnje_nema_procenu_i_ide_na_kraj()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var b = env.AddBeer("B", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            var r3 = env.AddReport(TestEnv.D(12));
            env.AddState(r1, a, 50, 50); env.AddState(r1, b, 50, 50);
            env.AddState(r2, a, 50, 50); env.AddState(r2, b, 40, 40);
            env.AddState(r3, a, 50, 50); env.AddState(r3, b, 30, 30);

            var s = await env.Analytics.GetStockAsync();

            Assert.Equal(new[] { "B", "A" }, s.Items.Select(x => x.NazivPiva).ToArray());
            Assert.Null(s.Items[1].DovoljnoZaDana);
        }

        [Fact]
        public async Task Zaliha_bez_naloga_je_prazna()
        {
            using var env = new TestEnv();
            var s = await env.Analytics.GetStockAsync();
            Assert.Empty(s.Items);
            Assert.Null(s.DatumStanja);
        }
    }
}
