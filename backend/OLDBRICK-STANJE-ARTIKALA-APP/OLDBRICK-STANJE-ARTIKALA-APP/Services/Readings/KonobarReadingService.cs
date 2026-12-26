using Microsoft.EntityFrameworkCore;
using OLDBRICK_STANJE_ARTIKALA_APP.Data;
using OLDBRICK_STANJE_ARTIKALA_APP.DTOs.Readings;
using OLDBRICK_STANJE_ARTIKALA_APP.Entities;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Services.Readings
{
    /// <summary>
    /// Ocitavanja konobara (task 037). Slika se cuva u bazi, smanjena (frontend salje JPEG ~100 KB),
    /// i brise se posle <see cref="ImageDays"/> dana (vrednost ostaje). Brisanje se radi pri slanju
    /// novog ocitavanja, pa ne treba poseban posao na serveru.
    /// </summary>
    public class KonobarReadingService : IKonobarReadingService
    {
        public const int ImageDays = 14;
        /// <summary>Koliko dana unazad konobar sme da salje (kao i slike: posle toga nema smisla)</summary>
        public const int MaxDaysBack = 14;
        public const int MaxImageBytes = 600 * 1024;
        /// <summary>Prosuto (kanta, litri): najvise toliko (task 040)</summary>
        public const float MaxProsutoLitara = 100;
        private static readonly string[] Kinds = { "vaga", "brojac", "prosuto" };

        private readonly AppDbContext _context;
        private readonly Func<DateTime> _utcNow;

        public KonobarReadingService(AppDbContext context) : this(context, () => DateTime.UtcNow) { }

        public KonobarReadingService(AppDbContext context, Func<DateTime> utcNow)
        {
            _context = context;
            _utcNow = utcNow;
        }

        public async Task<long> CreateAsync(CreateReadingDto dto, long? userId, string? username)
        {
            if (dto.Datum is null) throw new ArgumentException("Izaberite dan za koji šaljete.");
            var today = TodayBelgrade();
            if (dto.Datum > today) throw new ArgumentException("Dan ne može biti u budućnosti.");
            if (dto.Datum < today.AddDays(-MaxDaysBack)) throw new ArgumentException($"Dan ne može biti stariji od {MaxDaysBack} dana.");
            var vrsta = (dto.Vrsta ?? "").Trim().ToLowerInvariant();
            if (!Kinds.Contains(vrsta)) throw new ArgumentException("Vrsta mora biti 'vaga', 'brojac' ili 'prosuto'.");
            if (dto.Vrednost is null || float.IsNaN(dto.Vrednost.Value) || dto.Vrednost < 0 || dto.Vrednost > 1_000_000)
                throw new ArgumentException("Vrednost nije ispravna.");
            if (dto.Tocilica is < 1 or > 8) throw new ArgumentException("Točilica nije ispravna.");
            if (vrsta == "prosuto")
            {
                // Prosuto je jedna vrednost za ceo dan, bez piva (task 040)
                if (dto.IdPiva is not null || dto.Tocilica is not null) throw new ArgumentException("Otpis (prosuto) se šalje bez piva i točilice.");
                if (dto.Vrednost > MaxProsutoLitara) throw new ArgumentException("Prosuto nije ispravno (litri).");
                if (await _context.KonobarReadings.AnyAsync(r => r.Datum == dto.Datum && r.Vrsta == "prosuto"))
                    throw new DuplicateReadingException($"Otpis je već poslat za {dto.Datum.Value:dd.MM.} Ako vrednost nije dobra, javite adminu.");
            }
            else
            {
                await CheckBeerAsync(dto);
            }

            var reading = new KonobarReading
            {
                CreatedAt = _utcNow(),
                Datum = dto.Datum.Value,
                UserId = userId,
                Username = username,
                Vrsta = vrsta,
                IdPiva = dto.IdPiva,
                Tocilica = dto.Tocilica,
                Linija = Trim(dto.Linija, 8),
                Uredjaj = Trim(dto.Uredjaj, 32),
                Prepoznato = dto.Prepoznato,
                Vrednost = dto.Vrednost.Value,
                Sigurnost = dto.Sigurnost is null ? null : Math.Clamp(dto.Sigurnost.Value, 0, 100),
                Slika = DecodeImage(dto.Slika),
            };
            _context.KonobarReadings.Add(reading);
            await _context.SaveChangesAsync();
            await PurgeOldImagesAsync();
            return reading.Id;
        }

        // Vaga/brojac: pivo obavezno i aktivno; jedno ocitavanje po danu, pivu i tocilici
        private async Task CheckBeerAsync(CreateReadingDto dto)
        {
            if (dto.IdPiva is null) throw new ArgumentException("Izaberite pivo.");
            var beer = await _context.Beers.AsNoTracking().Where(b => b.Id == dto.IdPiva && b.IsActive).Select(b => b.NazivPiva).FirstOrDefaultAsync();
            if (beer is null) throw new ArgumentException("Pivo ne postoji ili nije aktivno.");
            // Jedno ocitavanje po danu, pivu i tocilici (bez tocilice = tocilica 1); ispravlja admin.
            var tap = dto.Tocilica ?? 1;
            if (await _context.KonobarReadings.AnyAsync(r => r.Datum == dto.Datum && r.IdPiva == dto.IdPiva && (r.Tocilica ?? 1) == tap))
                throw new DuplicateReadingException(
                    $"{beer}{(dto.Tocilica is null ? "" : $" (točilica {tap})")} je već poslato za {dto.Datum.Value:dd.MM.} Ako vrednost nije dobra, javite adminu.");
        }

        /// <summary>Ocitavanja za dan (nalog) <paramref name="day"/>, najnovija prva.</summary>
        public async Task<List<ReadingListItemDto>> ListForDayAsync(DateOnly day)
        {
            var rows = await _context.KonobarReadings
                .AsNoTracking()
                .Where(r => r.Datum == day)
                .OrderByDescending(r => r.CreatedAt)
                .Select(r => new
                {
                    r.Id, r.Datum, r.CreatedAt, r.Username, r.Vrsta, r.IdPiva, r.Tocilica, r.Linija, r.Uredjaj,
                    r.Prepoznato, r.Vrednost, r.Sigurnost, r.AdminVrednost, r.AdminIzmenjeno, r.AdminUsername,
                    ImaSliku = r.Slika != null,
                })
                .ToListAsync();
            var ids = rows.Where(r => r.IdPiva != null).Select(r => r.IdPiva!.Value).Distinct().ToList();
            var names = await _context.Beers.AsNoTracking().Where(b => ids.Contains(b.Id)).ToDictionaryAsync(b => b.Id, b => b.NazivPiva);
            var idNaloga = await _context.DailyReports.AsNoTracking().Where(d => d.Datum == day).Select(d => (int?)d.IdNaloga).FirstOrDefaultAsync();
            return rows.Select(r => new ReadingListItemDto
            {
                Id = r.Id,
                Datum = r.Datum,
                IdNaloga = idNaloga,
                CreatedAt = r.CreatedAt,
                Username = r.Username,
                Vrsta = r.Vrsta,
                IdPiva = r.IdPiva,
                NazivPiva = r.IdPiva != null && names.TryGetValue(r.IdPiva.Value, out var n) ? n : null,
                Tocilica = r.Tocilica,
                Linija = r.Linija,
                Uredjaj = r.Uredjaj,
                Prepoznato = r.Prepoznato,
                Vrednost = r.Vrednost,
                Sigurnost = r.Sigurnost,
                AdminVrednost = r.AdminVrednost,
                AdminIzmenjeno = r.AdminIzmenjeno,
                AdminUsername = r.AdminUsername,
                ImaSliku = r.ImaSliku,
            }).ToList();
        }

        public async Task<byte[]?> GetImageAsync(long id)
        {
            return await _context.KonobarReadings.AsNoTracking().Where(r => r.Id == id).Select(r => r.Slika).FirstOrDefaultAsync();
        }

        public async Task<ReadingListItemDto?> UpdateAsync(long id, UpdateReadingDto dto, string? adminUsername)
        {
            var r = await _context.KonobarReadings.FirstOrDefaultAsync(x => x.Id == id);
            if (r is null) return null;
            if (dto.AdminVrednost is not null && (float.IsNaN(dto.AdminVrednost.Value) || dto.AdminVrednost < 0 || dto.AdminVrednost > 1_000_000))
                throw new ArgumentException("Vrednost nije ispravna.");
            r.AdminVrednost = dto.AdminVrednost;
            r.AdminIzmenjeno = _utcNow();
            r.AdminUsername = adminUsername;
            await _context.SaveChangesAsync();
            return (await ListForDayAsync(r.Datum)).FirstOrDefault(x => x.Id == id);
        }

        public async Task<int> PurgeOldImagesAsync()
        {
            var limit = _utcNow().AddDays(-ImageDays);
            var old = await _context.KonobarReadings.Where(r => r.CreatedAt < limit && r.Slika != null).ToListAsync();
            foreach (var r in old) r.Slika = null;
            if (old.Count > 0) await _context.SaveChangesAsync();
            return old.Count;
        }

        // ---------- pomocno ----------

        private static string? Trim(string? s, int max)
        {
            if (string.IsNullOrWhiteSpace(s)) return null;
            s = s.Trim();
            return s.Length > max ? s[..max] : s;
        }

        /// <summary>base64 (ili data URL) -> JPEG bajtovi; samo JPEG, do MaxImageBytes.</summary>
        public static byte[]? DecodeImage(string? value)
        {
            if (string.IsNullOrWhiteSpace(value)) return null;
            var comma = value.IndexOf(',');
            var b64 = value.StartsWith("data:", StringComparison.OrdinalIgnoreCase) && comma > 0 ? value[(comma + 1)..] : value;
            byte[] bytes;
            try { bytes = Convert.FromBase64String(b64.Trim()); }
            catch (FormatException) { throw new ArgumentException("Slika nije ispravna."); }
            if (bytes.Length > MaxImageBytes) throw new ArgumentException("Slika je prevelika.");
            if (bytes.Length < 3 || bytes[0] != 0xFF || bytes[1] != 0xD8) throw new ArgumentException("Slika mora biti JPEG.");
            return bytes;
        }

        private static TimeZoneInfo Belgrade()
        {
            foreach (var id in new[] { "Europe/Belgrade", "Central Europe Standard Time" })
            {
                try { return TimeZoneInfo.FindSystemTimeZoneById(id); } catch (TimeZoneNotFoundException) { } catch (InvalidTimeZoneException) { }
            }
            return TimeZoneInfo.Utc;
        }

        private static DateTime ToBelgrade(DateTime utc) =>
            TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utc, DateTimeKind.Utc), Belgrade());

        private DateOnly TodayBelgrade() => DateOnly.FromDateTime(ToBelgrade(_utcNow()));
    }
}
