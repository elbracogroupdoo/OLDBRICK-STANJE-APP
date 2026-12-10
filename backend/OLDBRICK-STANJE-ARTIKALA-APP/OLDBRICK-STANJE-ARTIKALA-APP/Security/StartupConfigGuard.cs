using System.Text;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Security
{
    // Provera konfiguracije pri pokretanju (task 021). Bolje da backend odbije da se pokrene
    // nego da lokalno pogodi PROD bazu ili radi bez JWT kljuca.
    // PROD vrednosti dolaze iz varijabli okruzenja na hostingu (ConnectionStrings__DefaultConnection, Jwt__Key),
    // ne iz appsettings.json.
    public static class StartupConfigGuard
    {
        // Supabase ref PROD projekta (deo hosta/korisnika u connection stringu, nije tajna)
        public const string ProdProjectRef = "jhyfrkxlqc";

        // HmacSha256 trazi kljuc od najmanje 256 bita
        public const int MinJwtKeyBytes = 32;

        // Vraca listu gresaka; prazna lista = konfiguracija je u redu
        public static List<string> Validate(string? connectionString, string? jwtKey, bool isDevelopment)
        {
            var errors = new List<string>();

            if (string.IsNullOrWhiteSpace(connectionString))
            {
                errors.Add("Nema connection stringa (ConnectionStrings:DefaultConnection). " +
                    "Lokalno: appsettings.Development.json uz ASPNETCORE_ENVIRONMENT=Development. " +
                    "Hosting: varijabla okruzenja ConnectionStrings__DefaultConnection.");
            }
            else if (isDevelopment && connectionString.Contains(ProdProjectRef, StringComparison.OrdinalIgnoreCase))
            {
                errors.Add("Development okruzenje pokazuje na PROD bazu. Proveri appsettings.Development.json " +
                    "i varijable okruzenja (ConnectionStrings__DefaultConnection).");
            }

            if (string.IsNullOrWhiteSpace(jwtKey))
            {
                errors.Add("Nema JWT kljuca (Jwt:Key). Hosting: varijabla okruzenja Jwt__Key.");
            }
            else if (Encoding.UTF8.GetByteCount(jwtKey) < MinJwtKeyBytes)
            {
                errors.Add($"JWT kljuc je kraci od {MinJwtKeyBytes} bajta (Jwt:Key).");
            }

            return errors;
        }
    }
}
