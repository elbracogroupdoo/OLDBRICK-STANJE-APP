namespace OLDBRICK_STANJE_ARTIKALA_APP.DTOs.Readings
{
    /// <summary>Konobar salje ocitavanje iz skenera (task 037).</summary>
    public class CreateReadingDto
    {
        /// <summary>Dan (nalog) za koji konobar salje; obavezno</summary>
        public DateOnly? Datum { get; set; }
        public string? Vrsta { get; set; }
        public int? IdPiva { get; set; }
        public int? Tocilica { get; set; }
        public string? Linija { get; set; }
        public string? Uredjaj { get; set; }
        public float? Prepoznato { get; set; }
        public float? Vrednost { get; set; }
        public int? Sigurnost { get; set; }
        /// <summary>JPEG kao base64 (moze i "data:image/jpeg;base64,...")</summary>
        public string? Slika { get; set; }
    }

    public class CreatedReadingDto
    {
        public long Id { get; set; }
    }

    /// <summary>Red u admin listi (bez slike; slika ide posebno).</summary>
    public class ReadingListItemDto
    {
        public long Id { get; set; }
        public DateOnly Datum { get; set; }
        /// <summary>Nalog za taj dan, ako vec postoji</summary>
        public int? IdNaloga { get; set; }
        public DateTime CreatedAt { get; set; }
        public string? Username { get; set; }
        public string Vrsta { get; set; } = "";
        public int? IdPiva { get; set; }
        public string? NazivPiva { get; set; }
        public int? Tocilica { get; set; }
        public string? Linija { get; set; }
        public string? Uredjaj { get; set; }
        public float? Prepoznato { get; set; }
        public float Vrednost { get; set; }
        public int? Sigurnost { get; set; }
        public float? AdminVrednost { get; set; }
        public DateTime? AdminIzmenjeno { get; set; }
        public string? AdminUsername { get; set; }
        public bool ImaSliku { get; set; }
    }

    public class UpdateReadingDto
    {
        /// <summary>Ispravka admina; null = vrati na vrednost konobara</summary>
        public float? AdminVrednost { get; set; }
    }
}
