namespace OLDBRICK_STANJE_ARTIKALA_APP.Entities
{
    /// <summary>
    /// Ocitavanje konobara iz skenera (task 037): vaga ili brojac, pivo, vrednost i slika.
    /// Za sada samo za pracenje (admin vidi i ispravlja); kasnije AUTO/MANUAL upis u dnevno stanje.
    /// </summary>
    public class KonobarReading
    {
        public long Id { get; set; }
        public DateTime CreatedAt { get; set; }
        /// <summary>Dan (nalog) za koji je ocitavanje; nije isto sto i vreme slanja (posle ponoci = juce)</summary>
        public DateOnly Datum { get; set; }
        public long? UserId { get; set; }
        public string? Username { get; set; }
        /// <summary>"vaga" ili "brojac"</summary>
        public string Vrsta { get; set; } = "vaga";
        public int? IdPiva { get; set; }
        public int? Tocilica { get; set; }
        /// <summary>Linija brojaca (L1..L8)</summary>
        public string? Linija { get; set; }
        /// <summary>Serijski broj uredjaja (brojac)</summary>
        public string? Uredjaj { get; set; }
        /// <summary>Sta je skener prepoznao (null = nista)</summary>
        public float? Prepoznato { get; set; }
        /// <summary>Sta je konobar poslao (posle eventualne izmene)</summary>
        public float Vrednost { get; set; }
        public int? Sigurnost { get; set; }
        public float? AdminVrednost { get; set; }
        public DateTime? AdminIzmenjeno { get; set; }
        public string? AdminUsername { get; set; }
        /// <summary>JPEG, smanjen; brise se (NULL) posle 14 dana</summary>
        public byte[]? Slika { get; set; }
    }
}
