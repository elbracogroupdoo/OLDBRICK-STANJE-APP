using OLDBRICK_STANJE_ARTIKALA_APP.DTOs.Beers;

namespace OLDBRICK_STANJE_ARTIKALA_APP.DTOs.DailyReports
{
    public class DayBeforeStateDto
    {
        public int IdPiva { get; set; }
        public string NazivPiva { get; set; }
        public string TipMerenja { get; set; }
        public float? PrevVaga { get; set; }
        public float? PrevPos { get; set; }
        public int BrojTocilica { get; set; } = 1;
        public List<TapDto> PrevTocilice { get; set; } = new();
    }
}
