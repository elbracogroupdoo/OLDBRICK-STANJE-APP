// OCR stampanih natpisa i priveska sa 8 slika vage vlasnika (task 032), kako ih je procitao Tesseract
// posle findTextLines + straightenLabel + binarize (oba polozaja). tag = rezultat findStaraCiglaTag.
// kind: auto = mora sam da izabere tacno pivo; first = pita, tacno pivo je prvo; offer = tacno pivo je u ponudi.
export const LABEL_READS = [
  {
    "name": "r1-2150-ipa-polozeno",
    "tag": "ipa",
    "texts": [
      "TN",
      "ANT",
      "B11 BYBIS",
      "GYARACIGIA",
      "SA",
      "47"
    ],
    "beer": "Stara cigla IPA",
    "kind": "auto"
  },
  {
    "name": "s1-1150-paulaner",
    "tag": null,
    "texts": [
      "ER CN 3%",
      "FA ‘a",
      "\\ , LLaag pn {IN Y",
      "LANE R",
      "Ss Ng Nn s BA",
      "TN LPN Tn REY",
      "ARAN: ti d hl rw",
      "! NOE pa"
    ],
    "beer": "Paulaner svetli",
    "kind": "offer"
  },
  {
    "name": "s2-1800-svetla",
    "tag": "svetla",
    "texts": [
      "| Vo ;",
      "ASHES",
      "Ns a Lo]",
      "| 7 : gu — “ou To TRY Eee Th",
      "Srenio sro",
      "04/4 O124$"
    ],
    "beer": "Stara cigla svetla",
    "kind": "first"
  },
  {
    "name": "s3-2645-ipa",
    "tag": "ipa",
    "texts": [
      "viaccess",
      "\"1917 VI",
      "SN ¢ Car,",
      "0’, 9 0?",
      "y rn Pig SRI. pe 2A =",
      "£00 oy oe LAE, Togas Catt Ble a",
      "°",
      "- 4 J"
    ],
    "beer": "Stara cigla IPA",
    "kind": "auto"
  },
  {
    "name": "s4-2540-kozel",
    "tag": null,
    "texts": [
      "be Sa — sa TE i ry MSs by aE =",
      "Rese TIE py an ee—— ho on lr flo",
      "REL SOS bE §",
      "ONS SERN",
      "cv 0",
      "KO2¥",
      "Fl",
      "Z, %"
    ],
    "beer": "Kozel tamno",
    "kind": "first"
  },
  {
    "name": "s5-1165-psenica",
    "tag": null,
    "texts": [
      "SRY TREN",
      "INDINAS",
      "PSENICNI",
      "RA GLY AN",
      "— BY i Pats / p55 a7 Po",
      "A: 47 1 Wy © oA Er",
      "i YEA mE"
    ],
    "beer": "Paulaner psenica",
    "kind": "auto"
  },
  {
    "name": "s6-4015-paulaner",
    "tag": null,
    "texts": [
      "row “ues Cre YO Ta",
      "&N NEE ) , AN v'/. B=",
      "I'TLAAS",
      "SVETLI",
      "dANY",
      "ANER",
      "Jl ~~ th &",
      "nS IN AS Vp"
    ],
    "beer": "Paulaner svetli",
    "kind": "auto"
  },
  {
    "name": "s7-3525-psenica",
    "tag": null,
    "texts": [
      "& odd a",
      "ZR FI ULANER nr ENICN| A",
      "1 A eile y INN ASH TiNvInvS )",
      "I",
      "de: Pe",
      "A “\\ h8 ‘h TT wa",
      "NT ee [EY hay Le"
    ],
    "beer": "Paulaner psenica",
    "kind": "auto"
  }
];
