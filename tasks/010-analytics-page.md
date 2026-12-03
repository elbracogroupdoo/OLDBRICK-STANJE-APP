# 010 — Analitika: nova stranica sa statistikom (po periodima i po popisima)
Tip: feature | Status: done | Okruženje: DEV (backend + frontend)

## Stanje implementacije
**Backend (gotovo):** `AnalyticsController` (`[Authorize]`), `AnalyticsService` + `IAnalyticsService`, `DTOs/Analytics/AnalyticsDtos.cs`, registracija u `Program.cs`.
Endpointi: `GET /api/analytics/inventory-periods`, `summary?from&to[&compareFrom&compareTo]`, `beers?from&to`, `trend?from&to&bucket=day|week|month`, `inventory-differences?datum`.
- **Testovi:** 72 prolazi (29 novih u `AnalyticsTests.cs`): parity sa dnevnim računom u 13 scenarija (bure, kesa, kafa, dopuna, čišćenje, popis, rupa u datumima, točilice...), opseg i zbirovi, rang lista, kafa odvojeno, periodi po popisima, kartice i poređenje, trend, razlika na popisu.
- **Provera na stvarnim DEV podacima (17 naloga):** vaga 615.66, POS 574.75, odstupanje −40.91 i otpis 24.60 su **identični** zbirovima sačuvanih dnevnih totala (TAB2). Odgovori za sve endpointe do ~1 s. Bez tokena endpointi vraćaju 401.
- **Pretpostavka:** kafa je u gramima (`jedinica: "g"`, iz postojećeg koda fronta). Potvrditi.
- Pivo sa nepoznatim tipom merenja se u analitici preskače (ne ruši stranicu).

**Frontend (gotovo):** `src/pages/Analytics.jsx` na ruti `/all-reports` (učitava se lazy, iza prijave). Stari sadržaj stranice "Pogledaj sve" je obrisan po odluci vlasnika (nema taba "Dani"). Komponente u `src/components/analytics/`: `PeriodPicker` (Dan | Nedelja | Mesec | Godina | Popis, strelice, padajuća lista popisa), `SummaryCards`, `TrendCharts` (recharts), `BeerRanking`, `KafaCard`, `InventoryDifferences`, `periodUtils.js`; API sloj `src/api/analyticsApi.js`. Nazivi "Pogledaj sve" promenjeni u "Analitika" (donji meni, desktop meni, Početna).
- **Opseg (Od–Do):** šesta opcija perioda. Dva polja za datum (ograničena na raspon podataka), prečice (7 / 30 / 90 dana, "Sve"; bez duplikata kad je podataka malo), podrazumevano poslednjih 30 dana podataka. Neispravan opseg (Od posle Do, prazno polje) ne šalje upit i prikazuje poruku. Poređenje je sa prethodnim periodom iste dužine (backend). Trend: dnevno do 62 dana, nedeljno do 180, mesečno iznad. Zamenjuje obrisanu stranicu "Period" (task 012). Proveren u headless Chrome-u: brojevi za proizvoljne opsege se poklapaju sa API-jem (npr. 10–15. nov: vaga 331,96 L).
- **Sortiranje rang liste piva** (`BeerRanking.jsx`): kolona Vaga / POS / Manjak i smer (rastuće/opadajuće). Podrazumevano Vaga opadajuće; pri izboru Manjaka kreće od najvećeg manjaka (najnegativnije prvo). Izbor se čuva (stanje je u `Analytics.jsx`) i kad se promeni period. Kafa se ne sortira (odvojena kartica).
- Procenat promene poredi **prosečnu dnevnu vrednost** (periodi imaju različit broj dana) i prikazuje se samo ako prethodni period ima bar 3 dana (za tip "Dan" bar 1).
- Provera: lint čist na novim fajlovima, `npm run build` prolazi, 73 backend testa prolazi; stranica je otvorena u headless Chrome-u (telefon 390px i desktop 1280px) bez grešaka u konzoli; podaci se učitavaju za 0,5–1 s (prvi put posle starta ~7 s).
- Napomena: `src/App.css` ima ostatak Vite šablona (`#root { padding: 2rem; text-align: center }`) koji na telefonu oduzima 64px širine. Na stranici Analitika je neutralisan lokalno; globalno ispraviti u okviru redizajna uz proveru svih stranica.

## Cilj
Nova stranica **Analitika** (stavka u donjem meniju, ruta `/all-reports` zasad ostaje; postojeći "Pogledaj sve" ostaje kao tab **Dani**). USER dobija pregled potrošnje piva: rang lista po pivu (vaga i POS), izbor perioda (dan, nedelja, mesec, godina, **period između popisa**), trend i poređenje sa prethodnim periodom.

## Odluke vlasnika (do sada)
- Biblioteka za grafike: **recharts** (instalirana, `^3.11.3`).
- Nove endpointe pravi backend, front ne računa ništa sam.
- Predlozi: (1) rang lista piva po potrošnji, posebno vaga i POS; (2) izbor perioda po danima, nedeljama, mesecima, godinama i **po popisima** (popis resetuje stanje, pa je period između dva popisa posebna celina).

## Šta je period "po popisu"
Popis na dan D resetuje start narednog dana. Period k obuhvata dane od (popis k−1) + 1 dan do **popis k uključivo** (dan popisa pripada periodu koji se njim završava, jer je njegov kraj dana prebrojan). Prvi period počinje od prvog naloga, a poslednji, **tekući**, ide od poslednjeg popisa do poslednjeg naloga. Isto pravilo kao u `GetTotalsSinceLastInventoryAsync` (od dana posle popisa).

## Predlog sadržaja (prva verzija)
1. **Izbor perioda:** Dan / Nedelja / Mesec / Godina / Popis (za popis padajuća lista perioda sa datumima).
2. **Kartice:** potrošnja vaga (L), potrošnja POS (L), manjak (neto), otpis (kanta), uz poređenje sa prethodnim periodom iste dužine (↑ ↓ %).
3. **Rang lista piva:** po potrošnji, sa dve kolone/trake (vaga i POS) i manjkom po pivu.
4. **Trend:** grafik potrošnje i manjka po danima/nedeljama/mesecima.
5. **Razlika na popisu po pivu** (samo za period po popisu): koliko je popis ispravio (izmereno naspram stanja u programu pre resetovanja). To je stvarna slika šta je popis našao.
Kasnije (v2): dani u nedelji (toplotna mapa), dopune i trajanje bureta, upozorenja za neobičan manjak.

## Backend (novi endpointi, `[Authorize]`, bilo koja prijavljena rola)
- `GET /api/analytics/inventory-periods` — lista perioda po popisima (od, do, popis, tekući).
- `GET /api/analytics/summary?from&to` — kartice + prethodni period iste dužine.
- `GET /api/analytics/beers?from&to` — po pivu: vaga, POS, manjak, jedinica.
- `GET /api/analytics/trend?from&to&bucket=day|week|month` — vremenska serija.

### Kako se računa (važno)
Dnevna potrošnja po pivu **nije sačuvana** u bazi (čuvaju se samo dnevni totali, manjak i stanja). Poziv `GetAllStatesByIdNaloga` po danu bio bi presporo (udaljena baza, desetine upita po danu; godina = minuti). Zato: **jedan servis učita sve potrebno za period odjednom** (stanja, snapshot-e dopuna, popise, čišćenja, točilice) i računa u memoriji istim redosledom prioriteta kao `CalculateAndSaveAsync` (snapshot dopune → popis/prethodni dan → čišćenje → točilice). **Parity testovi** proveravaju da novi račun daje iste brojeve kao postojeći za svaki scenario iz postojećih 43 testova. Bez promene baze i bez migracije.
- Brojevi se računaju sveže jednom logikom, pa se kod starih dana posle popisa i rupe u datumima mogu malo razlikovati od starog sačuvanog manjka (vidi 008).
- Kafa ima drugu jedinicu (nije litar), pa se **prikazuje odvojeno** i ne ulazi u litarske zbirove (isto kao u dnevnom totalu).

## Frontend
`src/pages/Analytics.jsx` (tabovi Statistika | Dani), komponente za kartice, rang listu i trend (recharts), `src/api/analyticsApi.js`. Stil: Tailwind, postojeće boje (`#20242B`, `#2A2F36`, `#FACC15`).

## Testovi
Backend: xUnit (InMemory), parity testovi + testovi perioda po popisima (granice, tekući period, bez popisa). Frontend: ručno + `npm run build`.

## Otvoreno
- Jedinica za kafu (g?) i da li je prikazati ili sakriti.
- Potvrda definicije perioda po popisu (gore).
- Svi ostali endpointi u aplikaciji su javni (nema `[Authorize]`); analitika će biti zaštićena. Zaštita ostalih je posebna stavka u backlogu.
