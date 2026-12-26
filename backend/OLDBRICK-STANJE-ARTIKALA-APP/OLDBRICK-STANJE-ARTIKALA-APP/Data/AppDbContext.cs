using Microsoft.EntityFrameworkCore;
using OLDBRICK_STANJE_ARTIKALA_APP.Entities;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Data
{
    public class AppDbContext : DbContext
    {

        public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

        public DbSet<Users> Users => Set<Users>();

        public DbSet<Beer> Beers => Set<Beer>();

        public DbSet<DailyReport> DailyReports => Set<DailyReport>();

        public DbSet<DailyBeerState> DailyBeerStates => Set<DailyBeerState>();

        public DbSet<Restock> Restocks => Set<Restock>();

        public DbSet<InventoryReset> InventoryResets => Set<InventoryReset>();

        public DbSet<InventoryResetItem> InventoryResetItems => Set<InventoryResetItem>();

        public DbSet<DailyRestockSnapshot> DailyRestockSnapshots => Set<DailyRestockSnapshot>();

        public DbSet<DailyBeerShortage> DailyBeerShortages => Set<DailyBeerShortage>();
        public DbSet<DailyCleaningSnapshot> DailyCleaningSnapshots => Set<DailyCleaningSnapshot>();
        public DbSet<DailyBeerStateTap> DailyBeerStateTaps => Set<DailyBeerStateTap>();
        public DbSet<KonobarReading> KonobarReadings => Set<KonobarReading>();


        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<KonobarReading>(e =>
            {
                e.ToTable("konobar_readings");
                e.HasKey(x => x.Id);
                e.Property(x => x.Id).HasColumnName("id");
                e.Property(x => x.CreatedAt).HasColumnName("created_at");
                e.Property(x => x.Datum).HasColumnName("datum");
                e.Property(x => x.UserId).HasColumnName("user_id");
                e.Property(x => x.Username).HasColumnName("username");
                e.Property(x => x.Vrsta).HasColumnName("vrsta");
                e.Property(x => x.IdPiva).HasColumnName("id_piva");
                e.Property(x => x.Tocilica).HasColumnName("tocilica");
                e.Property(x => x.Linija).HasColumnName("linija");
                e.Property(x => x.Uredjaj).HasColumnName("uredjaj");
                e.Property(x => x.Prepoznato).HasColumnName("prepoznato");
                e.Property(x => x.Vrednost).HasColumnName("vrednost");
                e.Property(x => x.Sigurnost).HasColumnName("sigurnost");
                e.Property(x => x.AdminVrednost).HasColumnName("admin_vrednost");
                e.Property(x => x.AdminIzmenjeno).HasColumnName("admin_izmenjeno");
                e.Property(x => x.AdminUsername).HasColumnName("admin_username");
                e.Property(x => x.Slika).HasColumnName("slika");
            });

            modelBuilder.Entity<Users>(e =>
            {
                e.ToTable("users"); 
                e.HasKey(x => x.Id);
                e.HasIndex(x => x.Username).IsUnique();

                e.Property(x => x.Id).HasColumnName("id");
                e.Property(x => x.Username).HasColumnName("username");
                e.Property(x => x.PasswordHash).HasColumnName("password_hash");
                e.Property(x => x.Role).HasColumnName("role");
                e.Property(x => x.IsActive).HasColumnName("is_active");
                e.Property(x => x.CreatedAt).HasColumnName("created_at");
            });

            modelBuilder.Entity<Beer>(e =>
            {
                e.ToTable("TAB1");
                e.Property(e => e.Id).HasColumnName("id");
                e.Property(e => e.CreatedAt).HasColumnName("created_at").HasDefaultValueSql("now()")
                .ValueGeneratedOnAdd();
                e.Property(e => e.NazivPiva).HasColumnName("naziv_piva");
                e.Property(e => e.TipMerenja).HasColumnName("tip_merenja");
                e.Property(e => e.IsActive).HasColumnName("isActive");
                e.Property(e => e.BrojTocilica).HasColumnName("broj_tocilica");

            });

            modelBuilder.Entity<DailyReport>(e =>
            {
                e.ToTable("TAB2");

                e.HasKey(e => e.IdNaloga);

                e.Property(e => e.IdNaloga).HasColumnName("id_naloga");
                e.Property(e => e.CreatedAt).HasColumnName("created_at")
                .HasDefaultValueSql("now()")
                .ValueGeneratedOnAdd();
                e.Property(e => e.Datum).HasColumnName("datum");
                e.Property(e => e.TotalProsuto).HasColumnName("total_prosuto");
                e.Property(e => e.TotalPotrosenoVaga).HasColumnName("total_potroseno_na_vagi");
                e.Property(e => e.TotalPotrosenoProgram).HasColumnName("total_potroseno_u_programu");
                e.Property(e => e.IzmerenoProsuto).HasColumnName("vaga_izmereno_prosuto");
                e.Property(e => e.ProsutoRazlika).HasColumnName("prosuto_razlika");
            });

            modelBuilder.Entity<DailyBeerState>(e =>
            {
                e.ToTable("TAB3");
                e.HasKey(e => e.IdStanja);

                e.Property(e => e.IdStanja).HasColumnName("id_stanja");

                e.Property(e => e.CreatedAt)
                    .HasColumnName("created_at")
                    .HasDefaultValueSql("now()")
                    .ValueGeneratedOnAdd();

                e.Property(e => e.IdNaloga).HasColumnName("id_naloga");
                e.Property(e => e.IdPiva).HasColumnName("id_piva");

                e.Property(e => e.Izmereno).HasColumnName("izmereno");
                e.Property(e => e.StanjeUProgramu).HasColumnName("stanje_u_programu");
                e.Property(e => e.NazivPiva).HasColumnName("naziv_piva");
                e.Property(e => e.ProsutoJednogPiva).HasColumnName("prosuto_jednog_piva");

             
                e.HasIndex(e => new { e.IdNaloga, e.IdPiva }).IsUnique();

            });

            modelBuilder.Entity<Restock>(e =>
            {
                e.ToTable("restocks");
                e.HasKey(e => e.Id);

                e.Property(e => e.Id).HasColumnName("id");

                e.Property(e => e.CreatedAt).HasColumnName("created_at").HasDefaultValueSql("now()")
                .ValueGeneratedOnAdd();

                e.Property(e => e.IdNaloga).HasColumnName("id_naloga");
                e.Property(e => e.IdPiva).HasColumnName("id_piva");
                e.Property(e => e.Quantity).HasColumnName("quantity");
            });

            modelBuilder.Entity<InventoryReset>(e =>
            {
                e.ToTable("inventory_resets");
                e.HasKey(e => e.Id);
                e.Property(e => e.Id).HasColumnName("id");

                e.Property(e => e.CreatedAt).HasColumnName("created_at").HasDefaultValueSql("now()")
                .ValueGeneratedOnAdd();

                e.Property(e => e.DatumPopisa).HasColumnName("datum_popisa");
                e.Property(e => e.Napomena).HasColumnName("napomena");
            });

            modelBuilder.Entity<InventoryResetItem>(e =>
            {
                e.ToTable("inventory_reset_items");
                e.HasKey(e => e.Id);
                e.Property(e => e.Id).HasColumnName("id");
                e.Property(e => e.InventoryResetId).HasColumnName("inventory_reset_id");
                e.Property(e => e.IdPiva).HasColumnName("id_piva");
                e.Property(e => e.NazivPiva).HasColumnName("naziv_piva");
                e.Property(e => e.IzmerenoSnapshot).HasColumnName("izmereno_snapshot");
                e.Property(e => e.PosSnapshot).HasColumnName("pos_snapshot");
                e.Property(e => e.CreatedAt).HasColumnName("created_at").HasDefaultValueSql("now()")
                 .ValueGeneratedOnAdd();

            });

            modelBuilder.Entity<DailyRestockSnapshot>(e =>
            {
                e.ToTable("daily_restock_snapshots");

                e.HasKey(e => e.Id);

                e.Property(e => e.Id)
                    .HasColumnName("id");

                e.Property(e => e.IdNaloga)
                    .HasColumnName("id_naloga");

                e.Property(e => e.IdPiva)
                    .HasColumnName("id_piva");

                e.Property(e => e.AddedQuantity)
                    .HasColumnName("added_quantity");

                e.Property(e => e.IzmerenoSnapshot)
                    .HasColumnName("izmereno_snapshot");

                e.Property(e => e.PosSnapshot)
                    .HasColumnName("pos_snapshot");

                e.Property(e => e.SourceDate)
                    .HasColumnName("source_date");

                e.Property(e => e.SourceIdNaloga)
                    .HasColumnName("source_id_naloga");

                e.Property(e => e.CreatedAt)
                    .HasColumnName("created_at")
                    .HasDefaultValueSql("now()")
                    .ValueGeneratedOnAdd();

                e.Property(e => e.UpdatedAt)
                    .HasColumnName("updated_at")
                    .HasDefaultValueSql("now()")
                    .ValueGeneratedOnAddOrUpdate();


            });
            modelBuilder.Entity<DailyBeerShortage>(e =>
            {
                e.ToTable("daily_beer_shortage");

                e.HasKey(e => e.Id);

                e.Property(e => e.Id)
                    .HasColumnName("id");

                e.Property(e => e.IdNaloga)
                    .HasColumnName("id_naloga");

                e.Property(e => e.Datum)
                    .HasColumnName("datum");

                e.Property(e => e.IdPiva)
                    .HasColumnName("id_piva");

                e.Property(e => e.Manjak)
                    .HasColumnName("manjak");

                e.Property(e => e.CreatedAt)
                    .HasColumnName("created_at")
                    .HasDefaultValueSql("now()")
                    .ValueGeneratedOnAdd();
            });

            modelBuilder.Entity<DailyCleaningSnapshot>(e =>
            {
                e.ToTable("daily_cleaning_snapshots");
                e.HasKey(e => e.Id);
                e.Property(e => e.Id).HasColumnName("id");
                e.Property(e => e.IdPiva).HasColumnName("id_piva");
                e.Property(e => e.Datum).HasColumnName("datum");
                e.Property(e => e.BrojacStartAfterCleaning).HasColumnName("brojac_start");
                e.Property(e => e.IdNaloga).HasColumnName("IdNaloga");
                e.Property(e => e.CreatedAt).HasColumnName("created_at").
                HasDefaultValueSql("now()").ValueGeneratedOnAdd();
                e.Property(e => e.Tocilica).HasColumnName("tocilica");

            });

            modelBuilder.Entity<DailyBeerStateTap>(e =>
            {
                e.ToTable("TAB3_tocilice");
                e.HasKey(x => x.Id);
                e.Property(x => x.Id).HasColumnName("id");
                e.Property(x => x.IdNaloga).HasColumnName("id_naloga");
                e.Property(x => x.IdPiva).HasColumnName("id_piva");
                e.Property(x => x.Tocilica).HasColumnName("tocilica");
                e.Property(x => x.Izmereno).HasColumnName("izmereno");
                e.Property(x => x.CreatedAt).HasColumnName("created_at")
                    .HasDefaultValueSql("now()").ValueGeneratedOnAdd();
                e.HasIndex(x => new { x.IdNaloga, x.IdPiva, x.Tocilica }).IsUnique();
            });



        }
    }
}
