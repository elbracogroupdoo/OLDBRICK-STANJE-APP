# 019 — Analitika V2: lista sumnjivih dana + godišnja analiza anomalija
Tip: feature | Status: todo | Okruženje: DEV

## Cilj
U Analitici prikazati "sumnjive dane" (da i bez ispravke podataka korisnik vidi koji dani kvare statistiku), plus ostale V2 stavke iz 010 (dani u nedelji, dopune i trajanje bureta).

## Obrasci iz godišnje analize (PROD, read-only)
1. Pranje linije bez unetog Pranja (kese): 05.02., 17.03., 28.04., 18.06. → task 015/018.
2. Popis neaktivne kese (POS = brojač): 03.05., 03.09. → task 014.
3. Dani bez promene i naredni dan sa dvostrukom potrošnjom: 25.10./26.10., 13.11./14.11. → task 016.
4. Liči na popis, a nije evidentiran: 26.10., 03.04. (ne "04.04." kako je ranije greškom pisalo) → task 017.
5. Brojač pao bez Pranja (26.08., ispravljeno SQL-om; sprečava 013).
6–7. Ostalo iz analize: pogledati transkript sesije (putanja ispod) ako treba cela lista.

## Zahvaćeno (fajlovi)
- `backend/.../Services/Analytics/AnalyticsService.cs`, `AnalyticsController.cs`, `DTOs/Analytics/AnalyticsDtos.cs`.
- `frontend/.../src/pages/Analytics.jsx`, `src/components/analytics/*`, `src/api/analyticsApi.js`.

## Plan
1. Backend: endpoint (npr. `/api/analytics/anomalies?from&to`) sa istim pravilima kao upozorenja 015–017, računato iz stanja.
2. Frontend: kartica "Sumnjivi dani" sa datumom, tipom, kratkim objašnjenjem i linkom na izveštaj.
3. Deljena pravila praga: jedno mesto (backend), da frontend upozorenja i analitika ne razilaze.
4. Zatim V2 stavke: dani u nedelji, dopune/trajanje bureta.

## Testovi
- `AnalyticsTests`: svaki obrazac sa sintetičkim podacima iz primera.

## Beleške / odluke
- Transkript prethodne sesije (cela analiza): `C:\Users\pc\.claude\projects\d--COA-SVE-DOKUMENTA-COA-OLDBRICK-STANJA-APP\63594090-f4f9-4225-bbcf-48109487e4a3.jsonl`.
- Redosled koji sam predložio: 014 → 015 → 016 → 017 → 019, 018 po odluci vlasnika.
