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
