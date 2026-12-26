using OLDBRICK_STANJE_ARTIKALA_APP.DTOs.Readings;
using OLDBRICK_STANJE_ARTIKALA_APP.Services.Readings;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Tests
{
    // Task 037: ocitavanja konobara (vaga/brojac) sa slikom; dan (nalog) bira konobar;
    // admin pregled po danu i ispravka; slike 14 dana.
    public class KonobarReadingTests
    {
        // Najmanji "JPEG" za proveru (pocinje sa FF D8)
        private static readonly string Jpeg = Convert.ToBase64String(new byte[] { 0xFF, 0xD8, 0xFF, 0xE0, 1, 2, 3, 0xFF, 0xD9 });
        private static readonly DateOnly D24 = new(2026, 12, 24);

        private sealed class Clock
        {
            public DateTime Now = new(2026, 12, 24, 9, 0, 0, DateTimeKind.Utc); // 10:00 u Beogradu
            public DateOnly Today => DateOnly.FromDateTime(Now.AddHours(1));
        }

        private static int _lav; // podrazumevano pivo (vaga) iz Setup-a

        private static (TestEnv env, KonobarReadingService svc, Clock clock) Setup()
        {
            var env = new TestEnv();
            var clock = new Clock();
            _lav = env.AddBeer("Lav", "bure").Id;
            return (env, new KonobarReadingService(env.Ctx, () => clock.Now), clock);
        }

        private static CreateReadingDto Vaga(float vrednost, DateOnly datum, string? slika = null, int? idPiva = null) =>
            new() { Datum = datum, Vrsta = "vaga", Vrednost = vrednost, Slika = slika, IdPiva = idPiva ?? _lav };

        [Fact]
        public async Task Slanje_cuva_dan_vrednost_prepoznato_i_sliku()
        {
            var (env, svc, _) = Setup();
            using var _env = env;
            var beer = env.AddBeer("Tuborg", "kesa", tocilica: 2);

            var id = await svc.CreateAsync(new CreateReadingDto
            {
                Datum = D24, Vrsta = "brojac", IdPiva = beer.Id, Tocilica = 2, Linija = "L3", Uredjaj = "CM31102390",
                Prepoznato = 455.04f, Vrednost = 465.04f, Sigurnost = 60, Slika = "data:image/jpeg;base64," + Jpeg,
            }, 3, "konobar");

            var r = env.Ctx.KonobarReadings.Single(x => x.Id == id);
            Assert.Equal(D24, r.Datum);
            Assert.Equal("brojac", r.Vrsta);
            Assert.Equal(455.04f, r.Prepoznato);
            Assert.Equal(465.04f, r.Vrednost);
            Assert.Equal("konobar", r.Username);
            Assert.Equal(3, r.UserId);
            Assert.Equal(0xFF, r.Slika![0]);
        }

        [Fact]
        public async Task Dan_je_obavezan_ne_sme_u_buducnost_ni_stariji_od_14_dana()
        {
            var (env, svc, clock) = Setup();
            using var _env = env;
            await Assert.ThrowsAsync<ArgumentException>(() =>
                svc.CreateAsync(new CreateReadingDto { Vrsta = "vaga", Vrednost = 10, IdPiva = _lav }, 1, "k"));
            await Assert.ThrowsAsync<ArgumentException>(() => svc.CreateAsync(Vaga(10, clock.Today.AddDays(1)), 1, "k"));
            await Assert.ThrowsAsync<ArgumentException>(() => svc.CreateAsync(Vaga(10, clock.Today.AddDays(-15)), 1, "k"));
            Assert.True(await svc.CreateAsync(Vaga(10, clock.Today.AddDays(-14)), 1, "k") > 0);
            Assert.True(await svc.CreateAsync(Vaga(10, clock.Today), 1, "k") > 0);
        }

        [Fact]
        public async Task Posle_ponoci_moze_za_juce_jer_je_danas_u_Beogradu()
        {
            var (env, svc, clock) = Setup();
            using var _env = env;
            clock.Now = new DateTime(2026, 12, 24, 23, 30, 0, DateTimeKind.Utc); // 00:30 u Beogradu, 25.12.
            // 25.12. je "danas" u Beogradu (iako je u UTC jos 24.12.), a smena salje za 24.12.
            Assert.True(await svc.CreateAsync(Vaga(18.55f, D24), 1, "k") > 0);
            Assert.True(await svc.CreateAsync(Vaga(18.55f, new DateOnly(2026, 12, 25)), 1, "k") > 0);
        }

        [Theory]
        [InlineData("kafa", 1f)] // nepoznata vrsta
        [InlineData("vaga", -1f)] // negativna vrednost
        public async Task Neispravno_ocitavanje_se_odbija(string vrsta, float vrednost)
        {
            var (env, svc, _) = Setup();
            using var _env = env;
            await Assert.ThrowsAsync<ArgumentException>(() =>
                svc.CreateAsync(new CreateReadingDto { Datum = D24, Vrsta = vrsta, Vrednost = vrednost, IdPiva = _lav }, 1, "k"));
        }

        [Fact]
        public async Task Bez_vrednosti_neaktivno_pivo_ili_slika_koja_nije_JPEG_se_odbija()
        {
            var (env, svc, _) = Setup();
            using var _env = env;
            var off = env.AddBeer("Kozel tamno", "bure", active: false);
            await Assert.ThrowsAsync<ArgumentException>(() => svc.CreateAsync(new CreateReadingDto { Datum = D24, Vrsta = "vaga", IdPiva = _lav }, 1, "k"));
            await Assert.ThrowsAsync<ArgumentException>(() => svc.CreateAsync(Vaga(10, D24, idPiva: off.Id), 1, "k"));
            await Assert.ThrowsAsync<ArgumentException>(() =>
                svc.CreateAsync(Vaga(10, D24, Convert.ToBase64String(new byte[] { 0x89, 0x50, 0x4E })), 1, "k"));
            await Assert.ThrowsAsync<ArgumentException>(() => svc.CreateAsync(Vaga(10, D24, "nije base64 !!"), 1, "k"));
            var big = new byte[KonobarReadingService.MaxImageBytes + 1];
            big[0] = 0xFF; big[1] = 0xD8;
            await Assert.ThrowsAsync<ArgumentException>(() => svc.CreateAsync(Vaga(10, D24, Convert.ToBase64String(big)), 1, "k"));
        }

        [Fact]
        public async Task Lista_je_po_danu_za_koji_je_poslato_a_ne_po_vremenu_slanja()
        {
            var (env, svc, clock) = Setup();
            using var _env = env;
            var beer = env.AddBeer("Paulaner svetli", "bure");
            var d23 = new DateOnly(2026, 12, 23);
            clock.Now = new DateTime(2026, 12, 23, 23, 30, 0, DateTimeKind.Utc); // 00:30 u Beogradu 24.12, salje za 23.12.
            await svc.CreateAsync(Vaga(40.15f, d23, Jpeg, beer.Id), 1, "k");
            clock.Now = new DateTime(2026, 12, 24, 9, 0, 0, DateTimeKind.Utc);
            await svc.CreateAsync(Vaga(35.25f, D24), 1, "k");

            var list23 = await svc.ListForDayAsync(d23);
            var list24 = await svc.ListForDayAsync(D24);
            Assert.Single(list23);
            Assert.Equal("Paulaner svetli", list23[0].NazivPiva);
            Assert.Equal(d23, list23[0].Datum);
            Assert.True(list23[0].ImaSliku);
            Assert.Single(list24);
            Assert.False(list24[0].ImaSliku);
            Assert.Equal(35.25f, list24[0].Vrednost);
        }

        [Fact]
        public async Task Lista_kaze_koji_nalog_postoji_za_taj_dan()
        {
            var (env, svc, _) = Setup();
            using var _env = env;
            var nalog = env.AddReport(D24);
            await svc.CreateAsync(Vaga(11.5f, D24), 1, "k");
            await svc.CreateAsync(Vaga(12f, D24.AddDays(-1)), 1, "k");

            Assert.Equal(nalog.IdNaloga, (await svc.ListForDayAsync(D24))[0].IdNaloga);
            Assert.Null((await svc.ListForDayAsync(D24.AddDays(-1)))[0].IdNaloga);
        }

        [Fact]
        public async Task Admin_ispravka_i_vracanje_na_vrednost_konobara()
        {
            var (env, svc, _) = Setup();
            using var _env = env;
            var id = await svc.CreateAsync(new CreateReadingDto { Datum = D24, Vrsta = "brojac", Vrednost = 6168.30f, Prepoznato = 6168.30f, IdPiva = _lav }, 1, "k");

            var fixedRow = await svc.UpdateAsync(id, new UpdateReadingDto { AdminVrednost = 6158.30f }, "Admin");
            Assert.Equal(6158.30f, fixedRow!.AdminVrednost);
            Assert.Equal("Admin", fixedRow.AdminUsername);
            Assert.Equal(6168.30f, fixedRow.Vrednost); // vrednost konobara ostaje zapisana

            var reverted = await svc.UpdateAsync(id, new UpdateReadingDto { AdminVrednost = null }, "Admin");
            Assert.Null(reverted!.AdminVrednost);
            Assert.Null(await svc.UpdateAsync(999, new UpdateReadingDto { AdminVrednost = 1 }, "Admin"));
        }

        [Fact]
        public async Task Slike_starije_od_14_dana_se_brisu_a_vrednost_ostaje()
        {
            var (env, svc, clock) = Setup();
            using var _env = env;
            var oldId = await svc.CreateAsync(Vaga(11.5f, clock.Today, Jpeg), 1, "k");
            clock.Now = clock.Now.AddDays(13);
            var midId = await svc.CreateAsync(Vaga(12f, clock.Today, Jpeg), 1, "k");
            Assert.NotNull(await svc.GetImageAsync(oldId)); // 13 dana: jos tu

            clock.Now = clock.Now.AddDays(2); // stara je sada 15 dana
            await svc.CreateAsync(Vaga(13f, clock.Today), 1, "k"); // slanje pokrece brisanje

            Assert.Null(await svc.GetImageAsync(oldId));
            Assert.NotNull(await svc.GetImageAsync(midId));
            Assert.Equal(11.5f, env.Ctx.KonobarReadings.Single(x => x.Id == oldId).Vrednost);
        }

        [Fact]
        public async Task Pivo_je_obavezno()
        {
            var (env, svc, _) = Setup();
            using var _env = env;
            var ex = await Assert.ThrowsAsync<ArgumentException>(() =>
                svc.CreateAsync(new CreateReadingDto { Datum = D24, Vrsta = "vaga", Vrednost = 10 }, 1, "k"));
            Assert.Contains("pivo", ex.Message);
        }

        [Fact]
        public async Task Isto_pivo_isti_dan_ista_tocilica_ne_moze_dva_puta()
        {
            var (env, svc, _) = Setup();
            using var _env = env;
            var tuborg = env.AddBeer("Tuborg", "kesa", tocilica: 2);
            await svc.CreateAsync(Vaga(18.55f, D24), 1, "k");
            var ex = await Assert.ThrowsAsync<DuplicateReadingException>(() => svc.CreateAsync(Vaga(19f, D24), 2, "drugi"));
            Assert.Contains("Lav", ex.Message);
            Assert.Contains("24.12.", ex.Message);

            // drugi dan: moze
            Assert.True(await svc.CreateAsync(Vaga(18f, D24.AddDays(-1)), 1, "k") > 0);

            // kesa: svaka tocilica posebno; bez tocilice = tocilica 1
            CreateReadingDto Brojac(int? tap) => new() { Datum = D24, Vrsta = "brojac", Vrednost = 3082.39f, IdPiva = tuborg.Id, Tocilica = tap };
            await svc.CreateAsync(Brojac(1), 1, "k");
            Assert.True(await svc.CreateAsync(Brojac(2), 1, "k") > 0);
            var tapEx = await Assert.ThrowsAsync<DuplicateReadingException>(() => svc.CreateAsync(Brojac(2), 1, "k"));
            Assert.Contains("točilica 2", tapEx.Message);
            await Assert.ThrowsAsync<DuplicateReadingException>(() => svc.CreateAsync(Brojac(null), 1, "k"));

            Assert.Equal(3, (await svc.ListForDayAsync(D24)).Count);
        }

        // ---------- Prosuto (task 040) ----------

        private static CreateReadingDto Prosuto(float litri, DateOnly datum) =>
            new() { Datum = datum, Vrsta = "prosuto", Vrednost = litri, Prepoznato = 2.46f, Sigurnost = 60 };

        [Fact]
        public async Task Prosuto_se_salje_bez_piva_i_vidi_u_listi()
        {
            var (env, svc, _) = Setup();
            using var _env = env;
            var id = await svc.CreateAsync(Prosuto(2.5f, D24), 1, "k");
            var row = (await svc.ListForDayAsync(D24)).Single(x => x.Id == id);
            Assert.Equal("prosuto", row.Vrsta);
            Assert.Null(row.IdPiva);
            Assert.Null(row.NazivPiva);
            Assert.Equal(2.5f, row.Vrednost);
        }

        [Fact]
        public async Task Prosuto_jednom_dnevno_i_bez_piva_ili_tocilice()
        {
            var (env, svc, _) = Setup();
            using var _env = env;
            await svc.CreateAsync(Prosuto(2.5f, D24), 1, "k");
            var ex = await Assert.ThrowsAsync<DuplicateReadingException>(() => svc.CreateAsync(Prosuto(3f, D24), 2, "drugi"));
            Assert.Contains("Otpis je već poslat", ex.Message);
            Assert.True(await svc.CreateAsync(Prosuto(1.2f, D24.AddDays(-1)), 1, "k") > 0); // drugi dan moze

            var sPivom = Prosuto(1f, D24.AddDays(-2));
            sPivom.IdPiva = _lav;
            await Assert.ThrowsAsync<ArgumentException>(() => svc.CreateAsync(sPivom, 1, "k"));
            var sTocilicom = Prosuto(1f, D24.AddDays(-2));
            sTocilicom.Tocilica = 1;
            await Assert.ThrowsAsync<ArgumentException>(() => svc.CreateAsync(sTocilicom, 1, "k"));
            await Assert.ThrowsAsync<ArgumentException>(() => svc.CreateAsync(Prosuto(101f, D24.AddDays(-2)), 1, "k"));

            // prosuto ne smeta ocitavanju piva istog dana
            Assert.True(await svc.CreateAsync(Vaga(18.55f, D24), 1, "k") > 0);
        }
    }
}
