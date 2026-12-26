# 043 — Skener konobara: samo četiri izbora, „Prosuto“ → „Otpis“
Tip: ui | Status: done (čeka proveru na telefonu) | Okruženje: DEV

## Cilj (vlasnik, 2026-12-25)
Na ekranu za skeniranje stoje samo: **Vaga + pivo**, **Brojač + pivo**, **Kafa**, **Otpis**. „Otpis“ je dosadašnje „Prosuto“, preimenovano da ga konobari bolje razumeju.

## Urađeno
- `KonobarScan.jsx`:
  - izbori Vaga + pivo, Brojač + pivo, Kafa, Otpis (mreža 2×2, na širem ekranu 4 u redu);
  - probni režimi Broj, Naziv piva, Tekst (task 032) samo sakriveni (`hidden`), kod ostaje;
  - vraćanje poslednje slike posle ponovnog učitavanja stranice je radilo samo za probne režime (otvaralo bi skriveni „Broj“), pa se sada ne koristi;
  - opis ispod naslova „Skener“ ima rezervisana dva reda (`min-h-8`), pa kartica ispod ne skače kad tekst pređe u novi red;
  - tekstovi kod konobara: „Otpis (litri)“, „Otpis (kanta), litri“, „Uslikajte kantu za otpis“.
- Posle čitanja konobar vidi samo pročitanu vrednost (i pivo) i formu „Za slanje“. Sakriveno (`SHOW_SCAN_DETAILS = false`, kod ostaje):
  - upozorenje „Nesigurno (…) Slikajte ponovo…“ (vlasnik, 2026-12-26);
  - isečci „Pronađen naziv / Pronađen broj / Displej brojača / Oznake (žuto) i nivo piva (plavo)“;
  - „sigurnost X%“, kartice cifara sa procentom i „možda X“, mreža L1–L8 brojača;
  - izbor „Najniža oznaka iznad piva“ (1L–7L) kod otpisa; vrednost se i dalje ispravlja u polju za slanje;
  - „Pročitano: …“ ispod piva i vreme čitanja.
- Backend poruke koje konobar vidi: „Otpis je već poslat za dd.MM. …“, „Otpis (prosuto) se šalje bez piva i točilice.“
- Admin strana, baza (`vrsta = 'prosuto'`) i dnevni unos ostaju „Prosuto“: to je naziv polja u obračunu.
- Testovi: backend 156/156 (poruka za drugo slanje), frontend 218 prolazi; lint i build OK.
