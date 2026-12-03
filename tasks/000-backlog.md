# Backlog

Status: `[ ]` todo · `[~]` u toku · `[x]` gotovo. Dodaj nove zadatke na vrh svoje sekcije.

## Prioritet
- [x] **[chore]** Poređenje DEV šeme sa EF entitetima — [001](001-db-schema-diff.md). Otvoreno: RLS isključen na 6 tabela, nema unique na `users.username`.
- [x] **[bug]** Proveriti `httpClient.js` — `"Bearer" + token` (fali razmak) — [002](002-bearer-and-connstring.md).
- [x] **[chore]** Prestati ispisivati connection string u `Program.cs` — [002](002-bearer-and-connstring.md).
- [ ] **[chore]** Podesiti da `appsettings.json` ne nosi PROD kredencijale (env varijable na hostingu), da lokalni run ne može slučajno da pogodi PROD.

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
- [ ] **[ui]** Popis ekrana i komponenti + pravac redizajna (dogovoriti sa vlasnikom pre rada).

## Feature / bugovi
- [ ] _(upiši ovde)_

## Čišćenje
- [ ] **[chore]** Ukloniti `WeatherForecast.cs` i šablonski `copilot-instructions.md`.
