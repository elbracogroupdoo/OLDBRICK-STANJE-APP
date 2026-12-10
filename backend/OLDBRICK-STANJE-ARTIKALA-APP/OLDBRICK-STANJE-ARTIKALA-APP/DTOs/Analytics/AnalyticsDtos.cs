namespace OLDBRICK_STANJE_ARTIKALA_APP.DTOs.Analytics
{
    /// <summary>Period izmedju popisa (dan popisa pripada periodu koji se njime zavrsava).</summary>
    public class InventoryPeriodDto
    {
        public int Index { get; set; }
        public DateOnly From { get; set; }
        public DateOnly To { get; set; }
        public DateOnly? PopisDatum { get; set; }   // null = tekuci period (posle poslednjeg popisa)
        public bool IsCurrent { get; set; }
        public int ReportCount { get; set; }
    }

    public class BeerConsumptionDto
    {
        public int IdPiva { get; set; }
        public string NazivPiva { get; set; } = "";
        public string TipMerenja { get; set; } = "";
        public string Jedinica { get; set; } = "L";
        public float VagaPotrosnja { get; set; }
        public float PosPotrosnja { get; set; }
        public float Odstupanje { get; set; }       // POS - vaga (negativno = vise izlaza nego kucano)
        public int Dana { get; set; }
    }

    public class BeerConsumptionResponseDto
    {
        public DateOnly From { get; set; }
        public DateOnly To { get; set; }
        public List<BeerConsumptionDto> Beers { get; set; } = new();   // rang lista po vagi (bez kafe)
        public List<BeerConsumptionDto> Kafa { get; set; } = new();    // kafa odvojeno (druga jedinica)
    }

    public class PeriodTotalsDto
    {
        public DateOnly From { get; set; }
        public DateOnly To { get; set; }
        public int Dana { get; set; }
        public float VagaPotrosnja { get; set; }
        public float PosPotrosnja { get; set; }
        public float Odstupanje { get; set; }       // neto manjak (kao TotalProsuto), bez kafe
        public float Otpis { get; set; }            // izmereno prosuto (kanta)
        public float KafaVaga { get; set; }
        public float KafaPos { get; set; }
        public float KafaOdstupanje { get; set; }
    }

    /// <summary>Promena prosecne dnevne vrednosti u odnosu na prethodni period, u procentima.</summary>
    public class PeriodChangeDto
    {
        public float? VagaPct { get; set; }
        public float? PosPct { get; set; }
        public float? OdstupanjePct { get; set; }
        public float? OtpisPct { get; set; }
    }

    public class AnalyticsSummaryDto
    {
        public PeriodTotalsDto Current { get; set; } = new();
        public PeriodTotalsDto Previous { get; set; } = new();
        public PeriodChangeDto Promena { get; set; } = new();
    }

    public class TrendPointDto
    {
        public DateOnly Od { get; set; }
        public string Label { get; set; } = "";
        public int Dana { get; set; }
        public float Vaga { get; set; }
        public float Pos { get; set; }
        public float Odstupanje { get; set; }
        public float Otpis { get; set; }
        public float KafaVaga { get; set; }
        public float KafaPos { get; set; }
    }

    public class TrendResponseDto
    {
        public DateOnly From { get; set; }
        public DateOnly To { get; set; }
        public string Bucket { get; set; } = "day";
        public List<TrendPointDto> Points { get; set; } = new();
    }

    /// <summary>Dan cije brojke verovatno nisu stvarna potrosnja (greska pri unosu). Pravila su ista kao
    /// upozorenja pri unosu (013, 015, 016, 017), plus neobicno veliko odstupanje.</summary>
    public class SuspiciousDayDto
    {
        public DateOnly Datum { get; set; }
        public int IdNaloga { get; set; }
        public string Vrsta { get; set; } = "";     // pranje | brojac-pao | bez-promene | popis | odstupanje
        public string Naslov { get; set; } = "";
        public string Opis { get; set; } = "";
        public List<string> Piva { get; set; } = new();
        public float Odstupanje { get; set; }       // odstupanje tog dana za pivo (bez kafe)
    }

    // ---------- Task 020 ----------

    /// <summary>Prosecna potrosnja piva (bez kafe) za jedan dan u nedelji.</summary>
    public class WeekdayDto
    {
        public int Dan { get; set; }                // 1 = ponedeljak ... 7 = nedelja
        public string Naziv { get; set; } = "";
        public int Dana { get; set; }               // broj dana u proseku
        public float? ProsekVaga { get; set; }
        public float? ProsekPos { get; set; }
    }

    public class WeekdaysResponseDto
    {
        public DateOnly From { get; set; }
        public DateOnly To { get; set; }
        public int Iskljuceno { get; set; }         // sumnjivi dani (i dan posle "bez promene") van proseka
        public List<WeekdayDto> Days { get; set; } = new();
    }

    public class RestockSummaryDto
    {
        public int IdPiva { get; set; }
        public string NazivPiva { get; set; } = "";
        public string TipMerenja { get; set; } = "";
        public string Jedinica { get; set; } = "L";
        public int BrojDopuna { get; set; }
        public float Ukupno { get; set; }
        public float Prosek { get; set; }
        public DateOnly Poslednja { get; set; }
        public float? ProsekDanaIzmedju { get; set; }   // null = samo jedan dan sa dopunom
    }

    public class RestocksResponseDto
    {
        public DateOnly From { get; set; }
        public DateOnly To { get; set; }
        public List<RestockSummaryDto> Items { get; set; } = new();
    }

    public class StockItemDto
    {
        public int IdPiva { get; set; }
        public string NazivPiva { get; set; } = "";
        public string TipMerenja { get; set; } = "";
        public string Jedinica { get; set; } = "L";
        public float Stanje { get; set; }           // bure/kafa: vaga, kesa: PROGRAM
        public float? ProsekDnevno { get; set; }
        public float? DovoljnoZaDana { get; set; }  // null = nema potrosnje u poslednjih 30 dana
        public int DanaUProseku { get; set; }
    }

    public class StockResponseDto
    {
        public DateOnly? DatumStanja { get; set; }  // poslednji nalog
        public DateOnly? From { get; set; }         // pocetak prozora od 30 dana
        public int Iskljuceno { get; set; }
        public List<StockItemDto> Items { get; set; } = new();
    }

    /// <summary>Sta je popis ispravio: stvarno stanje (popis) naspram stanja u programu na kraju tog dana.</summary>
    public class InventoryDifferenceDto
    {
        public int IdPiva { get; set; }
        public string NazivPiva { get; set; } = "";
        public string TipMerenja { get; set; } = "";
        public string Jedinica { get; set; } = "L";
        public float? Izmereno { get; set; }
        public float? StanjeUProgramu { get; set; }
        public float PosSnapshot { get; set; }
        public float? Razlika { get; set; }         // PosSnapshot - StanjeUProgramu
    }
}
