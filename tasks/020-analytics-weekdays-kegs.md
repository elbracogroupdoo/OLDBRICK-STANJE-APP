# 020 — Analitika V2: dani u nedelji, dopune i trajanje bureta
Tip: feature | Status: gotovo (provereno u UI, 2026-12-09) | Okruženje: DEV

## Cilj
Ostatak V2 iz 010/019 (izdvojeno iz 019):
- Prosečna potrošnja po danu u nedelji (pon–ned) za izabrani period.
- Dopune: koliko je dodato po pivu u periodu (`restocks`).
- Trajanje bureta/kese i zaliha: "dovoljno za još X dana".

## Odluke vlasnika (2026-12-09)
1. Sva tri dela.
2. Sumnjivi dani (019) se **isključuju** iz proseka; isključuje se i dan posle "bez promene", jer nosi potrošnju za dva dana. Prvi nalog u bazi se ne računa (nema od čega).
3. Zaliha: prosek iz **poslednjih 30 dana** (opcija A), ne iz izabranog perioda. "Zaliha" je uvek današnje stanje, pa i prosek treba da bude skorašnji.

## Pravila
- **Dani u nedelji:** zbir vage za pivo (bez kafe) po danu ÷ broj važećih dana tog dana u nedelji. Dani bez naloga se ne broje.
- **Dopune:** broj redova u `restocks`, zbir i prosek količine; "na svakih" = (poslednji − prvi dan sa dopunom) ÷ (broj dana sa dopunom − 1). Više dopuna istog dana = jedan dan za razmak.
- **Zaliha:** stanje iz poslednjeg naloga ÷ prosečna dnevna potrošnja u 30 dana do tog naloga (bez sumnjivih dana). Bure i kafa: vaga. Kesa: stanje = PROGRAM, potrošnja = POS prodato (brojač ne pokazuje koliko je ostalo u kesi). Samo aktivna piva. Bez potrošnje → nema procene (na kraju liste).

## Urađeno
- Backend (`AnalyticsService`): `GetWeekdaysAsync`, `GetRestocksAsync`, `GetStockAsync`; zajednički `ExcludedDays` (koristi pravila iz 019, refaktorisano u `BuildSuspiciousDays`).
- Endpointi: `GET /api/analytics/weekdays?from&to`, `GET /api/analytics/restocks?from&to`, `GET /api/analytics/stock`.
- `WeekdaysRestocksStockTests.cs`: 8 testova (prosek po danu, isključen sumnjiv dan i dan posle, bez kafe, dopune sa razmakom i dve dopune istog dana, zaliha bure po vagi i kesa po programu, prozor 30 dana bez sumnjivih i neaktivnih, bez potrošnje, prazna baza). `TestEnv.AddRestock`. Ukupno 93/93.
- Frontend: `WeekdaysCard.jsx`, `RestocksCard.jsx`, `StockCard.jsx`. Leva kolona: Trend → Dani u nedelji → Zaliha → Kafa. Desna: Potrošnja po pivu → Dopune → Šta je popis ispravio. Zaliha se učitava jednom (ne zavisi od perioda); boje: crveno < 3 dana, žuto < 7. Dani u nedelji se ne prikazuju u prikazu "Dan".
- `npm run build` prolazi, lint bez poruka za izmenjene fajlove.

## Izmene posle prve provere (vlasnik)
- **Desktop širi:** sadržaj do 1400 px (bilo 5xl ≈ 1024 px). Kartice u 3 kolone iste širine (xl): Trend + Dani u nedelji | Potrošnja po pivu | Dopune + Kafa + Šta je popis ispravio. Tablet (lg): 2 kolone, treća grupa ispod u 2 kolone. Telefon: 1 kolona.
- **Zaliha odvojena od potrošnje:** tabovi „Potrošnja | Zaliha“ ispod naslova (izbor vlasnika od 3 predloga: traka na vrhu, tabovi, bočni panel). Tab Zaliha prikazuje pločice po pivu (3 u redu na desktopu), obojene po broju dana. Na tabu crvena oznaka = broj piva sa < 3 dana. Pragovi u `stockUtils.js`.

## Beleške
- PROD ima dva "Haineken" piva (bure do 06.02. i kesa); u Dopunama su dva reda.
