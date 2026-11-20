namespace OLDBRICK_STANJE_ARTIKALA_APP.DTOs.Beers
{
    public class TapDto
    {
        public int Tocilica { get; set; }
        public float? Start { get; set; }   // juce / posle ciscenja
        public float? End { get; set; }     // danasnja vrednost
    }

    public class TapValueDto
    {
        public int Tocilica { get; set; }
        public float? Izmereno { get; set; }
    }

    public class SetBrojTocilicaDto
    {
        public int BrojTocilica { get; set; }
    }
}
