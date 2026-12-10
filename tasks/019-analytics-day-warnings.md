# 019 — Analitika V2: lista sumnjivih dana + godišnja analiza anomalija
Tip: feature | Status: done | Okruženje: DEV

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
- **Opseg (2026-12-09):** 019 = samo "Sumnjivi dani". Dani u nedelji i dopune/trajanje bureta → [020](020-analytics-weekdays-kegs.md).
- **Tačka 3 (jedno mesto za pragove):** nije urađena kao zajednički kod. Upozorenja pri unosu ostaju u frontendu (rade pre čuvanja, bez poziva serveru), a prebacivanje u backend bi bio refaktor koji nije tražen. Pragovi su konstante u `AnalyticsService` sa komentarom da se menjaju zajedno sa `counterCheck.js`/`dayCheck.js`.
- **Link na izveštaj:** ruta `/daily-report/:idNaloga` ne čita id iz adrese (komponenta dobija prop), pa link ne bi radio. Umesto toga klik na sumnjiv dan prebacuje Analitiku na prikaz "Dan" za taj datum.
- **Neobično odstupanje (novo pravilo):** |odstupanje za pivo tog dana| ≥ 20 L, samo ako nijedno drugo pravilo ne objašnjava dan. PROD 2026 (približan SELECT): osim dana koje već hvataju 015/017, daje 04.02., 03.04., 04.06., 04.11., 05.11. Ostali dani su ispod 20 L (najjači običan dan 29.06. +18,28 L uz 338 L potrošnje).
- **Nalaz:** `TAB2.total_prosuto` na PROD-u sabira i kafu (grami) sa pivom. Npr. 03.04. "+28,71" i 05.11. "+40,55" su delom kafa. Analitika već odvaja kafu, pa pravila gledaju samo pivo.
- `daily_beer_shortage` na PROD-u se ne poklapa sa `TAB2` za sve dane (npr. 05.02. ne postoji, 20.08. −58,93), pa za analizu nije korišćen.

## Urađeno
- Backend: `GET /api/analytics/suspicious-days?from&to` → lista `SuspiciousDayDto` (datum, idNaloga, vrsta, naslov, opis, piva, odstupanje), najnoviji prvi.
  - Vrste: `pranje` (015), `brojac-pao` (013), `bez-promene` (016, opis kaže na koji dan je prebačena potrošnja), `popis` (017), `odstupanje` (≥ 20 L).
  - Računa se iz istog dnevnog računa kao ostatak Analitike (`GetDailyConsumptionAsync`): dopuna, popis, Pranje i točilice su već uračunati. `DailyBeerRow` dobio `EndVaga`/`EndPos`, `DailyDayInfo` dobio `HasPrev` (prvi nalog u bazi se ne proverava).
- `SuspiciousDaysTests.cs`: 10 testova (05.02. pranje, Pranje uneto i jak dan bez upozorenja, 26.08. brojač, 25.10. bez promene, prvi nalog, 26.10. popis, dan posle evidentiranog popisa, neobično odstupanje bez kafe, ispod praga, dopuna). Ukupno 85/85.
- DEV (05.–27.11.) daje 2 dana, oba "Dan bez promene" i oba tačna:
  - 13.11.: samo dopune (Kozel +30, Pšenica +60, Svetli +90, POS Haineken +40, Tuborg +80), a Tuborg je prešao na 2 točilice (T1 = jučerašnji brojač, T2 nova bez početka). Dnevni račun daje 0 potrošnje za sva piva. Isti slučaj kao PROD 13.11./14.11. (obrazac 3).
  - 20.11. (dan popisa): sve isto kao 19.11., osim dopune Stara cigla svetla +100.
  - 07.11. nije označen, i to je ispravno: start je popis od 06.11. (Haineken POS 107,80), pa je POS prodato 18,00 L uz brojač +17,81 L.
- Ručna provera (vlasnik): 28.11. sa Haineken brojač +30 / POS −3 → oznaka "Pranje". OK.
- Na zahtev vlasnika kartica je pomerena **na dno** Analitike i **zatvorena** je dok se ne klikne na naslov (strelica se okreće). Pri promeni perioda lista se ponovo zatvara.
- Frontend: `SuspiciousDays.jsx`, sa oznakom vrste, odstupanjem dana i objašnjenjem. Ako nema sumnjivih dana, prikazuje se kratko "Nema sumnjivih dana u ovom periodu". `npm run build` prolazi, lint bez poruka za izmenjene fajlove, `npm test` 34/34.
