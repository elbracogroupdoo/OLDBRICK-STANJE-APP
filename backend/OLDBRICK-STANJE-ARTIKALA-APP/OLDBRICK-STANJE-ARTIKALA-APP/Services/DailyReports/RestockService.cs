using Microsoft.EntityFrameworkCore;
using OLDBRICK_STANJE_ARTIKALA_APP.Data;
using OLDBRICK_STANJE_ARTIKALA_APP.DTOs.DailyReports;
using OLDBRICK_STANJE_ARTIKALA_APP.Services.BeerServices;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Services.DailyReports
{
    public class RestockService : IRestockService
    {
        private readonly AppDbContext _context;
        private readonly IProsutoService _prosutoService;
        private readonly IBeerService _beerService;
        private readonly IDailyReportService _dailyReportService;

        public RestockService(AppDbContext context, IProsutoService prosutoService,
            IBeerService beerService, IDailyReportService dailyReportService)
        {
            _context = context;
            _prosutoService = prosutoService;
            _beerService = beerService;
            _dailyReportService = dailyReportService;
        }

        public async Task<List<RestockForReportDto>> GetRestocksForNalogAsync(int idNaloga)
        {
            var result = await _context.Restocks
          .Where(r => r.IdNaloga == idNaloga)
          .Join(
              _context.Beers,
              restock => restock.IdPiva,
              article => article.Id,
              (restock, article) => new RestockForReportDto
              {
                  Id = restock.Id,
                  CreatedAt = restock.CreatedAt,
                  IdNaloga = restock.IdNaloga,
                  IdPiva = restock.IdPiva,
                  NazivPiva = article.NazivPiva,
                  Quantity = restock.Quantity
              }
          )
          .OrderByDescending(x => x.CreatedAt)
          .ToListAsync();

            return result;

        }

        public async Task<bool> DeleteRestockByIdAsync(int id)
        {
            var restock = await _context.Restocks
                .FirstOrDefaultAsync(r => r.Id == id);

            if (restock == null)
            {
                return false;
            }

            var beer = await _context.Beers
                .AsNoTracking()
                .FirstOrDefaultAsync(b => b.Id == restock.IdPiva);

            if (beer == null)
            {
                throw new KeyNotFoundException("Artikal nije pronađen.");
            }

            var snapshot = await _context.DailyRestockSnapshots
                .FirstOrDefaultAsync(x =>
                    x.IdNaloga == restock.IdNaloga &&
                    x.IdPiva == restock.IdPiva);

            if (snapshot == null)
            {
                throw new KeyNotFoundException("Daily restock snapshot nije pronađen.");
            }

            var tip = beer.TipMerenja?.Trim().ToLowerInvariant();
            var qty = restock.Quantity;

            using var tx = await _context.Database.BeginTransactionAsync();

            snapshot.AddedQuantity -= qty;

            if (tip == "bure" || tip == "kafa")
            {
                snapshot.IzmerenoSnapshot -= qty;
                snapshot.PosSnapshot -= qty;
            }
            else if (tip == "kesa")
            {
                snapshot.PosSnapshot -= qty;
            }
            else
            {
                throw new ArgumentException("Nepoznat tip merenja za ovaj artikal.");
            }

            snapshot.UpdatedAt = DateTime.UtcNow;

            var idNaloga = restock.IdNaloga;

            _context.Restocks.Remove(restock);

            await _context.SaveChangesAsync();

            // Start dana se promenio (dopuna je skinuta) -> preracunaj prosuto i manjak SAMO za taj dan.
            // Naredni dani se ne preracunavaju: njihov start dolazi iz kraja ovog dana, koji se ne menja,
            // pa se sacuvani podaci kasnijih dana ne dira.
            var hasStates = await _context.DailyBeerStates
                .AnyAsync(s => s.IdNaloga == idNaloga);

            if (hasStates)
            {
                await _dailyReportService.RecalculateProsutoJednogPivaAsync(idNaloga);
                await _prosutoService.CalculateAndSaveAsync(idNaloga);
                await _beerService.SaveDailyBeerShortageAsync(idNaloga);
            }

            await tx.CommitAsync();

            return true;
        }
    }
}
