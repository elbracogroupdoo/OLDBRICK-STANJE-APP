namespace OLDBRICK_STANJE_ARTIKALA_APP.DTOs.Konobar
{
    /// <summary>Aktivno pivo za skener (task 032): samo id i naziv, bez stanja i brojki.</summary>
    public class KonobarBeerDto
    {
        public int Id { get; set; }
        public string NazivPiva { get; set; } = null!;
    }
}
