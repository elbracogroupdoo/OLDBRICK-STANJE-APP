# Backlog

Status: `[ ]` todo · `[~]` u toku · `[x]` gotovo. Dodaj nove zadatke na vrh svoje sekcije.

## Prioritet
- [x] **[chore]** Poređenje DEV šeme sa EF entitetima — [001](001-db-schema-diff.md). Otvoreno: RLS isključen na 6 tabela, nema unique na `users.username`.
- [x] **[bug]** Proveriti `httpClient.js` — `"Bearer" + token` (fali razmak) — [002](002-bearer-and-connstring.md).
- [x] **[chore]** Prestati ispisivati connection string u `Program.cs` — [002](002-bearer-and-connstring.md).
- [ ] **[chore]** Podesiti da `appsettings.json` ne nosi PROD kredencijale (env varijable na hostingu), da lokalni run ne može slučajno da pogodi PROD.

## Testovi
- [ ] **[test]** Postaviti test infrastrukturu: backend (xUnit + EF InMemory/Testcontainers na DEV) i frontend (Vitest + Testing Library).
- [ ] **[test]** Pokriti poslovnu logiku: prosuto, potrošnja, cleaning override, restock recalculation, multi-tap kese.

## UI redizajn
- [ ] **[ui]** Popis ekrana i komponenti + pravac redizajna (dogovoriti sa vlasnikom pre rada).

## Feature / bugovi
- [ ] _(upiši ovde)_

## Čišćenje
- [ ] **[chore]** Ukloniti `WeatherForecast.cs` i šablonski `copilot-instructions.md`.
