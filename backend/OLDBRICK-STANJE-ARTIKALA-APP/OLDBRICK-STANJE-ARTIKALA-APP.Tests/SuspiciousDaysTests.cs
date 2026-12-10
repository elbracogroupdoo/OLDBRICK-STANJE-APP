namespace OLDBRICK_STANJE_ARTIKALA_APP.Tests
{
    /// <summary>
    /// Task 019: sumnjivi dani u Analitici. Ista pravila kao upozorenja pri unosu (013, 015, 016, 017)
    /// plus neobicno veliko odstupanje. Brojke su iz stvarnih PROD primera.
    /// </summary>
    public class SuspiciousDaysTests
    {
        [Fact]
        public async Task Pranje_bez_Pranja_05_02()
        {
            using var env = new TestEnv();
            var k = env.AddBeer("Tuborg", "Kesa");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, k, 1000, 500);
            env.AddState(r2, k, 1032.37f, 497.20f);   // brojac +32,37, POS prodato 2,80

            var res = await env.Analytics.GetSuspiciousDaysAsync(TestEnv.D(10), TestEnv.D(11));

            var x = Assert.Single(res);
            Assert.Equal("pranje", x.Vrsta);
            Assert.Equal(TestEnv.D(11), x.Datum);
            Assert.Equal(r2.IdNaloga, x.IdNaloga);
            Assert.Equal(new[] { "Tuborg" }, x.Piva);
            Assert.Contains("brojač +32,37 L, a POS prodato 2,80 L", x.Opis);
        }

        [Fact]
        public async Task Pranje_uneto_ili_jak_dan_nije_sumnjivo()
        {
            using var env = new TestEnv();
            var k = env.AddBeer("K", "Kesa");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            var r3 = env.AddReport(TestEnv.D(12));
            env.AddState(r1, k, 1000, 500);
            env.AddCleaning(r2, k, 1030);                 // pranje uneto: start = 1030
            env.AddState(r2, k, 1033, 497);
            env.AddState(r3, k, 1120, 422);               // jak dan: +87 L, POS 75 L

            Assert.Empty(await env.Analytics.GetSuspiciousDaysAsync(TestEnv.D(10), TestEnv.D(12)));
        }

        [Fact]
        public async Task Brojac_pao_26_08()
        {
            using var env = new TestEnv();
            var k = env.AddBeer("Tuborg", "Kesa");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, k, 2600, 500);
            env.AddState(r2, k, 13.20f, 470);

            var x = Assert.Single(await env.Analytics.GetSuspiciousDaysAsync(TestEnv.D(11), TestEnv.D(11)));
            Assert.Equal("brojac-pao", x.Vrsta);
            Assert.Contains("brojač pao za 2586,80 L", x.Opis);
        }

        [Fact]
        public async Task Dan_bez_promene_25_10_i_sledeci_dan_u_opisu()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var k = env.AddBeer("K", "Kesa");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            var r3 = env.AddReport(TestEnv.D(12));
            env.AddState(r1, a, 45.2f, 40.1f); env.AddState(r1, k, 5871.61f, 44.3f);
            env.AddState(r2, a, 45.2f, 40.1f); env.AddState(r2, k, 5871.61f, 44.3f);
            env.AddState(r3, a, 30f, 25f);     env.AddState(r3, k, 5900f, 16f);

            var x = Assert.Single(await env.Analytics.GetSuspiciousDaysAsync(TestEnv.D(10), TestEnv.D(12)));
            Assert.Equal("bez-promene", x.Vrsta);
            Assert.Equal(TestEnv.D(11), x.Datum);
            Assert.Contains("prebačena na 12.01.", x.Opis);
        }

        [Fact]
        public async Task Prvi_nalog_u_bazi_nije_dan_bez_promene()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            env.AddState(env.AddReport(TestEnv.D(10)), a, 100, 100);

            Assert.Empty(await env.Analytics.GetSuspiciousDaysAsync(TestEnv.D(10), TestEnv.D(10)));
        }

        [Fact]
        public async Task Neevidentiran_popis_26_10()
        {
            using var env = new TestEnv();
            var b1 = env.AddBeer("Stara cigla svetla", "Bure");
            var b2 = env.AddBeer("Paulaner svetli", "Bure");
            var b3 = env.AddBeer("Paulaner psenica", "Bure");
            var b4 = env.AddBeer("Nektar", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, b1, 85.00f, 104.45f); env.AddState(r1, b2, 120.70f, 128.95f);
            env.AddState(r1, b3, 50f, 52.3f);      env.AddState(r1, b4, 70f, 71f);
            env.AddState(r2, b1, 24.05f, 24.05f);  env.AddState(r2, b2, 76.95f, 76.95f);
            env.AddState(r2, b3, 40f, 40f);        env.AddState(r2, b4, 60f, 61.5f);

            var res = await env.Analytics.GetSuspiciousDaysAsync(TestEnv.D(11), TestEnv.D(11));

            var x = Assert.Single(res);
            Assert.Equal("popis", x.Vrsta);
            Assert.Equal(new[] { "Stara cigla svetla", "Paulaner svetli", "Paulaner psenica" }, x.Piva);   // Nektar nije poravnat
        }

        [Fact]
        public async Task Dan_posle_evidentiranog_popisa_nije_sumnjiv()
        {
            using var env = new TestEnv();
            var b1 = env.AddBeer("A", "Bure");
            var b2 = env.AddBeer("B", "Bure");
            var b3 = env.AddBeer("C", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, b1, 50, 55); env.AddState(r1, b2, 40, 44); env.AddState(r1, b3, 30, 33);
            env.AddReset(TestEnv.D(10), (b1, 50, 50), (b2, 40, 40), (b3, 30, 30));
            env.AddState(r2, b1, 50, 50); env.AddState(r2, b2, 38, 38); env.AddState(r2, b3, 30, 30);

            Assert.Empty(await env.Analytics.GetSuspiciousDaysAsync(TestEnv.D(11), TestEnv.D(11)));
        }

        [Fact]
        public async Task Neobicno_odstupanje_kad_ga_nista_drugo_ne_objasnjava()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("Paulaner svetli", "Bure");
            var b = env.AddBeer("Stara cigla svetla", "Bure");
            var f = env.AddBeer("Kafa", "Kafa");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 110); env.AddState(r1, b, 80, 90); env.AddState(r1, f, 500, 500);
            env.AddState(r2, a, 90, 86);   env.AddState(r2, b, 72, 73); env.AddState(r2, f, 300, 100);
            // pivo: A pos 24 - vaga 10 = +14; B 17 - 8 = +9 -> +23; kafa (+200 g) se ne racuna

            var x = Assert.Single(await env.Analytics.GetSuspiciousDaysAsync(TestEnv.D(11), TestEnv.D(11)));
            Assert.Equal("odstupanje", x.Vrsta);
            Assert.Equal(23f, x.Odstupanje, 2);
            Assert.Equal(new[] { "Paulaner svetli", "Stara cigla svetla" }, x.Piva);
            Assert.Contains("+23,00 L", x.Opis);
        }

        [Fact]
        public async Task Odstupanje_ispod_praga_i_kafa_nisu_sumnjivi()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var f = env.AddBeer("Kafa", "Kafa");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 100, 110); env.AddState(r1, f, 500, 500);
            env.AddState(r2, a, 80, 71);   env.AddState(r2, f, 300, 100);   // pivo +19

            Assert.Empty(await env.Analytics.GetSuspiciousDaysAsync(TestEnv.D(11), TestEnv.D(11)));
        }

        [Fact]
        public async Task Dopuna_nije_sumnjiva()
        {
            using var env = new TestEnv();
            var a = env.AddBeer("A", "Bure");
            var b = env.AddBeer("B", "Bure");
            var c = env.AddBeer("C", "Bure");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, a, 20, 22); env.AddState(r1, b, 20, 23); env.AddState(r1, c, 20, 24);
            env.AddRestockSnapshot(r2, r1, a, add: 50, izmereno: 70, pos: 72);
            env.AddState(r2, a, 60, 62); env.AddState(r2, b, 15, 18); env.AddState(r2, c, 15, 19);

            Assert.Empty(await env.Analytics.GetSuspiciousDaysAsync(TestEnv.D(11), TestEnv.D(11)));
        }
    }
}
