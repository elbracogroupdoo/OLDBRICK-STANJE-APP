using OLDBRICK_STANJE_ARTIKALA_APP.DTOs.Beers;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Tests
{
    /// <summary>
    /// Popravka 003 #6: brisanje dopune preracunava prosuto i manjak tog dana,
    /// ali NE dira sacuvane podatke narednih dana.
    /// </summary>
    public class RestockDeleteTests
    {
        private static void Eq(float expected, float actual) => Assert.Equal(expected, actual, 2);

        private static List<AddMoreBeerQuantityDto> Add(int idPiva, float kolicina)
            => new() { new AddMoreBeerQuantityDto { IdPiva = idPiva, Kolicina = kolicina } };

        [Fact]
        public async Task Brisanje_dopune_osvezava_i_manjak_tog_dana()
        {
            using var env = new TestEnv();
            var k = env.AddBeer("K", "Kesa");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, k, 1000, 500);
            await env.States.AddQuantityBatchAsync(r2.IdNaloga, Add(k.Id, 20));
            env.AddState(r2, k, 1030, 510);
            await env.Prosuto.CalculateAndSaveAsync(r2.IdNaloga);
            await env.Beers.SaveDailyBeerShortageAsync(r2.IdNaloga);
            env.Ctx.ChangeTracker.Clear();
            Eq(-20, env.Ctx.DailyBeerShortages.Single(x => x.IdNaloga == r2.IdNaloga).Manjak);

            await env.Restocks.DeleteRestockByIdAsync((int)env.Ctx.Restocks.Single().Id);

            env.Ctx.ChangeTracker.Clear();
            Eq(-40, env.Ctx.DailyBeerShortages.Single(x => x.IdNaloga == r2.IdNaloga).Manjak);
        }

        [Fact]
        public async Task Brisanje_dopune_za_dan_bez_stanja_vraca_snapshot_i_ne_pada()
        {
            using var env = new TestEnv();
            var k = env.AddBeer("K", "Kesa");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            env.AddState(r1, k, 1000, 500);
            await env.States.AddQuantityBatchAsync(r2.IdNaloga, Add(k.Id, 20)); // r2 jos nema stanja

            var deleted = await env.Restocks.DeleteRestockByIdAsync((int)env.Ctx.Restocks.Single().Id);

            Assert.True(deleted);
            env.Ctx.ChangeTracker.Clear();
            Assert.Empty(env.Ctx.Restocks);
            var snap = env.Ctx.DailyRestockSnapshots.Single(s => s.IdNaloga == r2.IdNaloga);
            Eq(500, snap.PosSnapshot);
            Eq(0, snap.AddedQuantity);
        }

        [Fact]
        public async Task Brisanje_dopune_ne_menja_sacuvane_podatke_narednih_dana()
        {
            using var env = new TestEnv();
            var k = env.AddBeer("K", "Kesa");
            var r1 = env.AddReport(TestEnv.D(10));
            var r2 = env.AddReport(TestEnv.D(11));
            var r3 = env.AddReport(TestEnv.D(12));
            env.AddState(r1, k, 1000, 500);
            await env.States.AddQuantityBatchAsync(r2.IdNaloga, Add(k.Id, 20));
            env.AddState(r2, k, 1030, 510);
            env.AddState(r3, k, 1050, 500);
            await env.Prosuto.CalculateAndSaveAsync(r2.IdNaloga);

            // sentinel: ako bi se lanac preracunavao, ova vrednost bi se prepisala
            r3.TotalProsuto = 999;
            await env.Ctx.SaveChangesAsync();

            await env.Restocks.DeleteRestockByIdAsync((int)env.Ctx.Restocks.Single().Id);

            Eq(999, env.ReportFromDb(r3.IdNaloga).TotalProsuto);
            Eq(-40, env.ReportFromDb(r2.IdNaloga).TotalProsuto);
        }
    }
}
