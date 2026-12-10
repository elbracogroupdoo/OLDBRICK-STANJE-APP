# 022 — Sitna čišćenja
Tip: chore | Status: gotovo (čeka korak na serveru) | Okruženje: DEV

## Odluka vlasnika (2026-12-10)
U ovaj task idu samo izmene bez vidljive promene u aplikaciji. `#root` iz `App.css` i stare lint greške ostaju za redizajn.

## Urađeno
1. **`helpers.js` `deleteDailyReport`:** `throw new error(...)` → `throw new Error(...)`. Pre ispravke bi se umesto poruke "Ovaj nalog ne postoji" javila "error is not defined". Test kroz `node --test` nije izvodljiv, jer `helpers.js` zavisi od Vite-a (`import.meta.env`, importi bez ekstenzije). ESLint (`no-undef`) je grešku prijavljivao pre ispravke, a posle ispravke je fajl čist.
2. **Obrisani ostaci šablona:** `WeatherForecast.cs` (ništa ga nije koristilo) i `backend/.../.github/copilot-instructions.md` (Azure pravila za Copilot, nevezana za projekat).
3. **`appsettings.Development.json` se ne objavljuje.** U `.csproj` je dodato `CopyToPublishDirectory="Never"`. Provereno sa `dotnet publish`: u izlazu je samo `appsettings.json`.
4. **`App.css`:** obrisani nekorišćeni `.logo`, `.card`, `.read-the-docs` i animacija; nijedna komponenta ih ne koristi. `#root` je ostao nepromenjen, pa izgled stranica ostaje isti.

Provere: backend 103/103, frontend testovi 34/34, `npm run build` prolazi.

## Otvoreno
- [ ] Vlasnik: u MonsterASP File Manager-u obrisati `appsettings.Development.json` sa servera. Publish ne briše postojeće fajlove, a stara verzija verovatno ima i zakomentarisan PROD string.

## Ostavljeno za redizajn
- `#root` u `App.css` (padding 2rem, centriran tekst, max 1280 px) važi za sve stranice. Analitika ga poništava sa `-mx-8 -mt-8 text-left`. Ako se ukloni, menja se izgled Početne, Unosa i Logina.
- 33 stare lint greške (nekorišćene promenljive, prazni `catch`), većinom u `DailyReports.jsx`.
