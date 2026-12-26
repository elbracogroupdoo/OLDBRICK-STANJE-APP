# Backlog

Status: `[ ]` todo · `[~]` u toku · `[x]` gotovo. Dodaj nove zadatke na vrh svoje sekcije.

## Prioritet
- [x] **[chore]** Poređenje DEV šeme sa EF entitetima — [001](001-db-schema-diff.md). Otvoreno: RLS isključen na 6 tabela, nema unique na `users.username`.
- [x] **[bug]** Proveriti `httpClient.js` — `"Bearer" + token` (fali razmak) — [002](002-bearer-and-connstring.md).
- [x] **[chore]** Prestati ispisivati connection string u `Program.cs` — [002](002-bearer-and-connstring.md).
- [x] **[chore]** Podesiti da `appsettings.json` ne nosi PROD kredencijale (env varijable na hostingu), da lokalni run ne može slučajno da pogodi PROD — [021](021-prod-secrets-out-of-appsettings.md). PROD vrednosti su u varijablama na runasp.net, lokalni `appsettings.json` je prazan, provera pri pokretanju radi (103 testa). Provereno na PROD-u.

## Testovi
- [x] **[test]** Test infrastruktura (xUnit + EF InMemory) i testovi za nalaze iz 003 — [004](004-test-infrastructure.md). 18 zelenih, 4 preskočena (nalazi 1, 3, 4, 6).
- [x] **[bug]** Nalaz #1 iz [003](003-business-logic-audit.md) — [005](005-fix-carried-values.md).
- [x] **[bug]** Nalaz #6 iz [003](003-business-logic-audit.md) — [006](006-fix-restock-delete-recalc.md).
- [x] **[bug]** Nalaz #4 iz [003](003-business-logic-audit.md) — [007](007-fix-prosuto-jednog-piva.md).
- [x] **[bug]** Nalaz #3 iz [003](003-business-logic-audit.md) — [008](008-fix-inventory-baseline-gap.md). Svi nalazi sa testovima (#1, #3, #4, #6) su zatvoreni. Frontend testovi (Vitest) još ne postoje.
- [x] **[chore]** Analiza poslovne logike — [003](003-business-logic-audit.md). Sledeće: testovi za nalaze 1, 3, 4, 6, pa popravke.
- [ ] **[test]** Postaviti test infrastrukturu: backend (xUnit + EF InMemory/Testcontainers na DEV) i frontend (Vitest + Testing Library).
- [ ] **[test]** Pokriti poslovnu logiku: prosuto, potrošnja, cleaning override, restock recalculation, multi-tap kese.

## UI redizajn
- [~] **[ui]** Moderna, responsive Login stranica — [030](030-login-redesign.md). Prvi korak ka USER (konobar) panelu.
- [x] **[ui]** Moderniji kalendar i dugmad na Unosu, kružić (0–100%, od 12h u smeru kazaljke) pri kreiranju naloga — [025](025-calendar-and-buttons-refresh.md). Kalendar sada piše mesec latinicom.
- [x] **[ui]** Prozor za potvrdu brisanja naloga i piva u stilu aplikacije, umesto `window.confirm` — [026](026-delete-nalog-confirm-modal.md).
- [x] **[ui]** Upozorenja pri čuvanju stanja u prozoru (umesto `window.confirm`) i zeleni krug sa kvačicom pri upisu stanja — [027](027-save-warnings-and-progress-ring.md).
- [x] **[ui]** Kalendar: kvadratići sa razmakom umesto krugova; okvir kvadratića se puni pri kreiranju naloga — [028](028-calendar-square-tiles.md).
- [x] **[feature]** Upozorenje kad je brojač kese manji od jučerašnjeg (prevencija greške od 26.08. na PROD-u) — [013](013-counter-decrease-warning.md).
- [x] **[ui]** Mobilni donji meni umesto hamburgera — [009](009-mobile-bottom-nav.md) (3 stavke: Početna, Unesi, Analitika).
- [x] **[feature]** Analitika: nova stranica sa statistikom po periodima i popisima — [010](010-analytics-page.md). Backend i frontend gotovi (73 testa, poklapa se sa TAB2 na DEV-u), uključujući sortiranje rang liste i opciju "Opseg". V2: dani u nedelji, dopune i trajanje bureta, upozorenja za neobičan manjak.
- [x] **[ui]** Uklonjene stranice "Prethodni dan" i "Period" (stari linkovi vode na Analitiku) — [012](012-remove-prev-day-and-period.md). Opcija "Opseg" (Od–Do) dodata u Analitiku. `new error(...)` u `helpers.js` ispravljen u 022.
- [x] **[ui]** Svetla/tamna tema, objašnjenja uz procente, boje tooltipa — [011](011-theme-and-tooltips.md). Otvoreno: proveriti modale i pojedinačni izveštaj u svetloj temi.
- [ ] **[ui]** Ispraviti ostatak Vite šablona u `src/App.css` (`#root` padding i centriranje) uz proveru svih stranica. Odloženo za redizajn (022). Uz to i 33 stare lint greške, većinom u `DailyReports.jsx`.
- [ ] **[ui]** Popis ekrana i komponenti + pravac redizajna (dogovoriti sa vlasnikom pre rada).
- [x] **[feature]** Sesija traje godinu dana, da korisnik ne ispada iz Analitike — [024](024-long-session.md). `Jwt:ExpireMinutes` = 525600 (van git-a). Na PROD-u.
- [~] **[bug]** Analitika i dalje javlja "Sesija je istekla" — [029](029-analytics-session-still-expires.md). Bez `ExpireMinutes` token važi godinu dana; istekao token vodi na prijavu pa nazad na Analitiku. Na PROD-u od 14.12. (+ varijabla `Jwt__ExpireMinutes`), čeka proveru.
- [x] **[chore]** Bez detaljnih grešaka i Swagger-a na PROD-u — [023](023-hide-error-details-and-swagger-on-prod.md). Samo lokalno; PROD vraća kratku poruku, 108 testova. Provereno na PROD-u.
- [x] **[chore]** Skoro svi API endpointi su javni — rešeno u [031](031-konobar-role-and-shell.md): svi admin kontroleri traže `ADMIN`. Javan je ostao samo `GET /api/auth/hash`.

## Feature / bugovi
- [x] **[ui]** Slika očitavanja (modal skenera, Očitavanja): dupli klik uvećava / vraća — [044](044-uvecanje-slike-ocitavanja.md).
- [x] **[ui]** Skener konobara: samo Vaga + pivo, Brojač + pivo, Kafa, Otpis (bivše „Prosuto“) — [043](043-skener-konobar-meni.md).
- [~] **[feature]** Prenos skeniranih vrednosti (vaga, brojač, kafa, prosuto) u formu dnevnog unosa jednim klikom; PROGRAM ručno, čuvanje kao i do sada — [042](042-prenos-skenera-u-unos.md). Kasnije: PROGRAM iz sky POS API-ja.
- [x] **[feature]** Unos dnevnog stanja: uz „Potrošnja POS“ prikazati i potrošnju VAGA/BROJAČ — [034](034-vaga-consumption-on-entry.md). Samo front, 148 testova. Provereno u UI na DEV-u.
- [~] **[feature]** Očitavanja konobara: izmena vrednosti, slanje sa slikom (14 dana), pregled za admina; kasnije AUTO/MANUAL — [037](037-ocitavanja-konobara.md).
- [~] **[feature]** Dnevni unos: „Unos dnevnog stanja (skener)“, modal sa skeniranim vrednostima i slikama za taj nalog (za sada samo prikaz) — [038](038-unos-stanja-skener.md).
- [~] **[feature]** Skener vage za kafu (sivi LCD, grami) — [039](039-skener-kafe.md). Čita tačno 1605 i 1244.
- [~] **[feature]** Skener prosutog piva (kanta sa oznakama litara, 1 decimala) — [040](040-skener-prosuto.md). Radi na prvoj slici (2,5 L); čeka još slika.
- [ ] **[feature]** Tara: umanjenje izmerene vrednosti (bure, posuda za kafu) — [041](041-tara-umanjenje.md). Čeka informacije vlasnika.
- [~] **[feature]** Skener brojača (Cooler Manager, OLED): vrednost linije za pivo (Haineken = CM71101717 / L1) — [036](036-skener-brojaca.md).
- [ ] **[feature]** Skener vage, unapređenja za kasnije: provera sa jučerašnjim stanjem, 3 snimka sa glasanjem, uputstvo u kameri — [035](035-skener-vage-unapredjenja.md).
- [~] **[feature]** Konobar: probni skener — tekst sa papira čita se u browseru (tesseract.js) — [032](032-konobar-probni-skener.md). Čeka probu na telefonu.
- [~] **[feature]** USER (konobar) panel: isti Login, poseban interfejs `/konobar`, bez pristupa admin delu — [031](031-konobar-role-and-shell.md). Admin API je zaštićen (`ADMIN`), 129 + 59 testova. Sledeće: slikanje vage → čitanje (OCR/LLM) → admin potvrđuje jednim klikom.
Iz godišnje analize anomalija na PROD-u (predloženi redosled: 014 → 015 → 016 → 017 → 019; 018 po odluci vlasnika):
- [x] **[bug]** Popis: neaktivna kesa dobija POS = brojač — [014](014-fix-popis-inactive-kesa.md). Opcija A: POS iz stanja tog dana; 75 testova zeleno.
- [x] **[feature]** Upozorenje: brojač kese skočio, POS nije (nedostaje Pranje) — [015](015-warn-counter-jump-without-pos.md). Pravilo: višak ≥ 10 L i ≥ 40% brojača (PROD 2026: 16 upozorenja, bez lažnih). Provereno u UI.
- [x] **[feature]** Upozorenje: dan bez promene — [016](016-warn-no-change-day.md). Potvrda pri čuvanju kad su sva piva ista kao juče (PROD 2026: samo 25.10.). Provereno u UI.
- [x] **[feature]** Upozorenje: unos liči na popis, a popis nije evidentiran — [017](017-warn-looks-like-inventory.md). ≥ 3 bureta POS = vaga, a juče nisu (PROD 2026: samo 26.10.). Provereno u UI.
- [x] **[chore]** Ispravka podataka za 4 dana bez Pranja (05.02., 17.03., 28.04., 18.06.) + popisi neaktivnih kesa — [018](018-prod-data-correction-pranje-days.md). **Odluka: PROD podaci se ne menjaju**, fokus je prevencija (013–017 pokrivaju sve slučajeve).
- [x] **[feature]** Analitika V2: lista sumnjivih dana — [019](019-analytics-day-warnings.md). Kartica na dnu Analitike (otvara se klikom), 85 testova zeleno. Provereno u UI.
- [x] **[feature]** Analitika V2: dani u nedelji, dopune/trajanje bureta, zaliha — [020](020-analytics-weekdays-kegs.md). Tabovi „Potrošnja | Zaliha“, 3 kolone na desktopu, 93 testa zeleno. Provereno u UI.

## Za čišćenje posle istrage na PROD-u
- [ ] Opozvati Supabase access token i ukloniti MCP: `claude mcp remove supabase-prod`.
- [ ] Rotirati DB lozinku (stara je bila u logovima; nova ide samo u varijablu na hostingu, vidi [021](021-prod-secrets-out-of-appsettings.md)), anonimni `/api/auth/hash` proveriti.
- [x] `helpers.js` `deleteDailyReport`: `throw new error(...)` → `new Error(...)` — [022](022-small-cleanups.md).
- [ ] Svetla tema: proveriti modale i pojedinačni izveštaj. (Ćirilični mesec u kalendaru rešen u [025](025-calendar-and-buttons-refresh.md).)

## Čišćenje
- [x] **[chore]** Sitna čišćenja — [022](022-small-cleanups.md): obrisani `WeatherForecast.cs` i šablonski `copilot-instructions.md`, `appsettings.Development.json` se ne objavljuje, iz `App.css` obrisane nekorišćene klase. Otvoreno: obrisati `appsettings.Development.json` sa servera.
