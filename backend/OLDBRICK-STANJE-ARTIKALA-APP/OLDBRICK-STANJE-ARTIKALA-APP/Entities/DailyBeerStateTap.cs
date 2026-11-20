namespace OLDBRICK_STANJE_ARTIKALA_APP.Entities
{
    public class DailyBeerStateTap
    {
        public long Id { get; set; }
        public int IdNaloga { get; set; }
        public int IdPiva { get; set; }
        public int Tocilica { get; set; }
        public float Izmereno { get; set; }
        public DateTime CreatedAt { get; set; }
    }
}
