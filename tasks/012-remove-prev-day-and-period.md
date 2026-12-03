# 012 — Uklanjanje stranica "Prethodni dan" i "Period"
Tip: chore (ui) | Status: done (commit-ovano na development) | Okruženje: DEV (samo frontend)

## Cilj
Obrisati sa fronta stranice "Prethodni dan" (`/daybefore-report`) i "Period" (`/weekly-reports`), jer njihovu ulogu preuzima Analitika.

## Provera pre brisanja (nema konflikta)
- `DayBeforeReports.jsx` je bio tanak omotač oko `DailyReportPreview`. Ta komponenta **ostaje**: koristi je stranica "Unesi" (`DailyReports.jsx`) i ruta `/daily-report/:idNaloga`.
- `LastWeekReports.jsx` je koristio samo dve API funkcije (`getByRangeTotalProsuto`, `getProsutoByRangeForEachBeer`).
- `getDayBeforeStates` **ostaje**: koristi je unos dnevnog stanja (`SaveDailyReportStates.jsx`), nije vezan za obrisanu stranicu.

## Zahvaćeno (fajlovi)
- Obrisano: `src/pages/DayBeforeReports.jsx`, `src/pages/LastWeekReports.jsx`.
- `src/App.jsx`: uklonjeni importi; stare rute `/daybefore-report` i `/weekly-reports` preusmeravaju na `/all-reports` (Analitika), da stari linkovi ne vode na praznu stranu.
- `src/components/BottomNav.jsx`: ostale 3 stavke (Početna, Unesi, Analitika), broj kolona prati broj stavki. `/daily-report/:id` i `/report-details` sada označavaju "Unesi" (ranije "Izveštaji").
- `src/pages/Home.jsx`: uklonjena dva dugmeta.
- `src/api/helpers.js`: uklonjene funkcije koje su koristile samo obrisane stranice (`getDailyReportJustByDate`, `getByRangeTotalProsuto`, `getProsutoByRangeForEachBeer`). **Backend endpointi nisu dirani** (`by-date`, `total-by-range`, `range-report-for-oneBeer`).

## Rupe / posledice
- ~~Izgubljen izbor proizvoljnog opsega datuma (Od–Do)~~ — **rešeno**: Analitika ima opciju "Opseg" (vidi 010).
- Prečica "juče" više ne postoji; pregled bilo kog dana ostaje preko stranice "Unesi" (kalendar).

## Provera
Headless Chrome: `/weekly-reports` i `/daybefore-report` završavaju na `/all-reports`; Početna ima dva dugmeta; meni ima tri stavke; nema grešaka u konzoli; `npm run build` prolazi. Ukupan broj lint grešaka u projektu pao sa 38 na 27 (uklonjeni fajlovi su ih nosili). Stara greška koja ostaje: `helpers.js` `deleteDailyReport` koristi `new error(...)` (malo slovo).
