# 025 — Moderniji kalendar i dugmad, kružić pri kreiranju naloga
Tip: ui | Status: done (na dev-u, čeka main) | Okruženje: DEV

## Cilj
Odluka vlasnika (2026-12-10): prva vizuelna promena je da kalendar i dugmad na stranici za unos izgledaju modernije. Kad se kreira novi nalog, oko tog datuma se iscrtava kružić od 0 do 100%: kreće od 12h i ide u smeru kazaljke na satu.

## Zahvaćeno (fajlovi)
- `src/components/Calendar.jsx`: novi izgled i kružić (`DayRing`).
- `src/pages/DailyReports.jsx`: dugmad (`ActionButton`) i pokretanje kružića.
- `src/utils/ringProgress.js` i `ringProgress.test.js`: računanje napretka kružića.
- `src/index.css`: animacija `cal-pop`.

## Urađeno
**Kalendar**
- Strelice su lucide ikonice u okruglim dugmićima, a „Danas“ je pilula pored naziva meseca.
- Mesec se piše latinicom (`sr-Latn-RS`); ranije je zbog `sr-RS` bio ćirilicom (stavka iz backloga).
- Datumi su krugovi:
  - izabran: žut;
  - nalog: blago zelen, sa tačkicom;
  - popis: plav, sa ikonicom;
  - danas: žuti prsten.
- Na dnu je legenda (Nalog, Popis, Danas) i izabrani datum u formatu `10.12.2026.`.

**Kružić pri kreiranju**
- Pojavljuje se samo kad se klikne datum za koji još nema naloga.
- Dok se čeka odgovor servera, ide ka 90% i sve sporije. Kad odgovor stigne, dopuni se do 100%, kružić nestane i datum kratko „iskoči“.
- Traje najmanje 0,7 s, da se vidi i kad je server brz.
- Ako kreiranje ne uspe, kružić je crven i nestane.
- Ako se u međuvremenu klikne drugi datum, stari kružić se ne završava na pogrešnom datumu.

**Dugmad na Unosu** (Pranje, Dodaj pivo, Upravljaj artiklima, Popis)
- Zaobljena dugmad sa ikonicom u boji.
- Na telefonu su raspoređena 2×2, na računaru u redu.
- „Pranje“ je i dalje isključeno dok nije izabran datum i ima objašnjenje na hover.

**Ostala dugmad na Unosu** (zahtev vlasnika posle prvog pregleda)
- Zajednički stilovi su u `src/components/ui/buttons.js`:
  - `btn("primary" | "secondary" | "danger", "sm" | "md" | "lg")`;
  - `closeBtn` (okruglo X).
- Ispod kalendara:
  - „Unesi dnevno stanje“ je veliko žuto dugme;
  - „Izmeni stanje“ i „Obriši nalog“ su ispod, jedno pored drugog. Obriši je crveno, ali blaže.
- „Detaljno dnevno stanje artikala“, i u prozoru za unos „Dodaj količine“, „Obriši unose“, „Sačuvaj stanje/izmene“ i „OK“.
- Dodaj količine: „Dodaj sve“ i „Obriši“ uz svaku dopunu.
- Pranje: „Sačuvaj pranje“. Popis: „Izvrši popis“ i „OK“.
- Dodaj pivo i Upravljaj artiklima: Otkaži/Sačuvaj, okrugli −/+ za točilice, Obriši.
- Sva X dugmad u prozorima su okrugla, sa ikonicom.
- Fajlovi: `SaveDailyReportStates.jsx`, `DailyReportPreview.jsx`, `AddQuantityBatch.jsx`, `ClearingSnapshots.jsx`, `ClearingSnapshotsModal.jsx`, `AddBeerModal.jsx`, `ManageBeersModal.jsx`, `DailyReports.jsx`.
- Analitika, Login i Navbar nisu dirani.

**Prozor „Detaljno dnevno stanje“** (zahtev vlasnika, `ReportDetails.jsx`, `DailyReportPreview.jsx`)
- Prvi pokušaj je promenio previše: ukupne brojke su bile na vrhu, a tabela drugačija. Vlasnik ga je odbio, pa je `ReportDetails.jsx` vraćen na staro.
- Raspored, tabela i ukupne brojke (dole) ostaju kao pre. Promenjene su samo sitnice:
  - zaobljenije kartice i tabela (`rounded-xl`);
  - unutrašnja polja `bg-white/5` umesto `bg-black/20`, što izgleda lepše i u svetloj temi;
  - oznaka BROJAČ/VAGA je zaobljena pilula;
  - upozorenje ima ikonicu umesto ⚠;
  - brojevi su poravnati (`tabular-nums`).
- Zaglavlje prozora: ikonica, naslov, dan i datum („sreda, 10.12.2026.“) i broj naloga. Zaglavlje ostaje vidljivo, skroluje se samo sadržaj.

**Ispod kalendara i prozori** (zahtev vlasnika)
- Zajednički izgled prozora je u `src/components/ui/modal.jsx`:
  - `ModalHeader`: ikonica u žutom kvadratiću, naslov, podnaslov i okruglo X;
  - `modalPanel`, `modalBackdrop`, `inputCls`, `labelCls`.
- **Ispod kalendara:** „Manjak vaga - potrošnja POS“ i „Otpis“ su dve kartice jedna pored druge. Tekst i boje su isti; dugme „Detaljno…“ je preko cele širine.
- **Pranje:**
  - Ranije se otvaralo kao dva prozora jedan preko drugog. `DailyReports` je pravio svoj prozor, a unutra je `CleaningSnapshotsModal` pravio još jedan, plus naslov u formi. Sada je jedan prozor.
  - Obrisani su nekorišćeni `kesaBeers`/`articlesLoading` i njihov poziv `getAllArticles`, koji se pozivao samo za taj spoljni prozor.
  - Polja za brojač su zaobljena i poravnata desno.
  - Poruka „samo za nalog koji nije sačuvan“ je kartica na vrhu.
- **Dodaj pivo:** zaglavlje sa ikonicom. Padajući meni za tip merenja zamenila su dva dugmeta, BROJAČ i VAGA; vrednosti `Kesa`/`Bure` su iste.
- **Upravljanje pivima:**
  - zaglavlje sa podnaslovom;
  - kartice po pivu, a neaktivno pivo je bleđe;
  - tip je oznaka-pilula;
  - poruka „Uspešno sačuvano“ ima ikonicu.
- **Popis:**
  - zaglavlje sa podnaslovom;
  - Datum i Napomena stoje jedno pored drugog na računaru;
  - BROJAČ blok ima oznaku „obavezno“, a POS polja su poravnata desno;
  - prozor „Popis uspešno izvršen“ ima zelenu ikonicu.

**Pozadina prozora** (zahtev vlasnika): svi prozori na Unosu imaju istu pozadinu kao aplikacija, `#20242B` umesto `#1f2937` i `#111827`. To važi za: `modalPanel`, Detaljno stanje, Unos stanja, Dodaj količine, statusni popup, Upravljanje (poruka o uspehu), Popis i njegov popup o uspehu. Ivica `border-white/10` odvaja prozor od pozadine.

**Popis bez skrola** (zahtev vlasnika): prozor nema unutrašnji skrol (`max-h`/`overflow-y-auto` uklonjeni). Točkić miša više ne menja vrednost u POS poljima (`onWheel` → blur), kao što je već bilo kod Pranja.

**Posle brisanja naloga** (zahtev vlasnika): datum više nije izabran. `handleDeleteNalog` sada prazni i `datum`, ne samo `idNaloga`. Kalendar ostaje na istom mesecu, a dugmad za nalog su isključena dok se ne izabere novi datum.

Logika naloga se ne menja: isti pozivi `getNalogByDate`/`createNalogByDate`.

## Testovi
- `ringProgress.test.js` (5): počinje od 0; dok se čeka ne prelazi 90%; brz odgovor i dalje traje minimum; spor odgovor se dopunjava do 100; nikad ne ide unazad.
- Frontend 39/39, `npm run build` prolazi.
- Lint: svaki izmenjen fajl ima isti broj (starih) grešaka kao pre izmene; `buttons.js` je čist.

## Otvoreno
- [x] Vlasnik: pregled lokalno, odobreno za dev (2026-12-11).
- [ ] Merge na main i provera na Vercel-u.
