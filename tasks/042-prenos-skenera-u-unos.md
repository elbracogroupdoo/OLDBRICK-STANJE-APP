# 042 — Prenos skeniranih vrednosti u unos dnevnog stanja
Tip: feature | Status: in-progress | Okruženje: DEV

## Cilj (vlasnik, 2026-12-25)
Iz modala „Unos dnevnog stanja (skener)“ admin jednim klikom upisuje u nalog vrednosti vage, brojača, kafe i prosutog, kao kod ručnog upisa.

## Odluke (vlasnik)
- Skener ne daje PROGRAM (POS). PROGRAM se za sada kuca ručno; povezivanje sa POS-om (sky POS ima API, nije javan — vlasnik će ih kontaktirati) je za kasnije.
- Zato prenos **ne upisuje sam**: popuni formu ručnog unosa, admin dopiše PROGRAM i čuva istim putem kao i do sada (isti obračun i sva upozorenja 013, 015–017).
- Kafa je obično polje VAGA u formi (ima svoj obračun i analitiku, ne ulazi u ukupne).
- Neposlato: polje ostaje prazno, nudi se jučerašnja vrednost (možda nije bilo prodaje).

## Urađeno (2026-12-25, DEV, samo front)
- `utils/scanTransfer.js`: `scanToForm(rows)` (polja: vaga/kafa → VAGA, brojač po točilici, prosuto → PROSUTO; ispravka admina ima prednost; kafa bez decimala; spisak poslatog i neposlatog) i `mergeScan` (menja samo VAGA/BROJAČ i poslate točilice, PROGRAM ostaje).
- Modal skenera: dno modala „Prenesi u unos stanja“ (ili „Prenesi u izmenu stanja“ ako je stanje već upisano), sa brojem poslatih vrednosti; isključeno kad ništa nije poslato. `ReadingsDayList` dobio `footer`.
- Forma ručnog unosa posle prenosa:
  - žuti okvir iznad liste: koliko je preneto, šta nije poslato, podsetnik za PROGRAM;
  - pivo sa skenera ima oznaku „skener“, polje žuti okvir;
  - prazno neposlato polje: dugme „↺ juče: 45.20“ upiše jučerašnju vrednost (po točilici za kese);
  - prosuto: „prosuto sa skenera (litri)“.
- Stanje već upisano: otvara se izmena sa upisanim vrednostima, skenirane menjaju samo VAGA/BROJAČ i prosuto.
- Testovi: `scanTransfer.test.js` (3). Frontend 221 (218 prolazi, 3 todo). Build OK; lint u `SaveDailyReportStates.jsx` isti kao pre (12 starih).

## Čeka
- Provera u UI na DEV-u (vlasnik).
- Tara ([041](041-tara-umanjenje.md)): oduzimanje ide u `scanToForm`, kad stignu podaci.
- Kasnije: PROGRAM iz POS-a.
