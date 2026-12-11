# OLDBRICK Stanja App

Evidencija stanja piva (pivnica): dnevni izveštaji, točilice (tap), kese, restock, prosuto, inventory reset. **Aplikacija je u produkciji.**

## Stack
- `backend/OLDBRICK-STANJE-ARTIKALA-APP/OLDBRICK-STANJE-ARTIKALA-APP/` — **C# ASP.NET Core 8 (NE Node)**, EF Core + Npgsql, JWT, Swagger. Controllers → Services (interfejs + impl) → `AppDbContext`; DTOs po domenu.
- `frontend/OLDBRICK-STANJA-APP-FRONT/` — React 19 + Vite + Tailwind 4, **čist JS (bez TS, tako ostaje)**, axios, react-router. `src/{api,components,pages}`.
- Baza: Supabase Postgres (DEV i PROD). Front deploy: Vercel. Back: runasp.net.

## Pokretanje
- Back: `dotnet run --launch-profile https` u backend projektu (https://localhost:7073, Swagger na `/swagger`). Mora `ASPNETCORE_ENVIRONMENT=Development`.
- Front: `npm run dev` (port 5174, proxy `/api` → 7073); `npm run build`, `npm run lint`.
- Testovi: trenutno ne postoje (vidi `tasks/`).

## ⚠️ PROD BAZA — NE DIRATI
- `appsettings.json` = **PROD** connection string. `appsettings.Development.json` = DEV baza i važi samo uz Development okruženje.
- Nikad ne pokretati backend, EF migracije, SQL ili skripte protiv prod baze. Pre bilo kakve DB operacije proveriti okruženje/host (DEV ref `octnzauqwk…`, PROD ref `jhyfrkxlqc…`).
- Ne ispisivati, ne logovati i ne commit-ovati lozinke/JWT key. `appsettings*.json` su u .gitignore. `Program.cs` trenutno ispisuje connection string u konzolu — ne širiti taj log.
- Frontend `.env` pokazuje na PROD API; za lokalni rad koristiti `.env.local`.

## Pravila rada
- Komunikacija sa korisnikom na srpskom; kod, imena i komentari kao što je već u fajlu.
- Prati postojeći stil i strukture; minimalne izmene, bez refaktora koji nije tražen. Ne dodavati TypeScript.
- Svaki task = md fajl u `tasks/` (vidi `tasks/README.md`). Novi feature → test; bug → test koji ga reprodukuje gde je izvodljivo.
- Pre commit-a: `npm run build`/`lint` (front) i `dotnet build` (back). Commit/push samo na zahtev.
- Poslovna logika (potrošnja, prosuto, cleaning override, restock, multi-tap kese) je osetljiva — pročitaj relevantne servise (`ProsutoService`, `DailyBeerStateService`, `TapBaselineService`, `RestockService`) pre izmene.

## Poznato / za proveru
- `src/api/httpClient.js`: `"Bearer" + token` bez razmaka — proveriti (vidi tasks).
- `WeatherForecast.cs` i `.github/copilot-instructions.md` u backendu su šablonski ostaci.
- UI redizajn je planiran; držati se Tailwind-a i postojećih komponenti dok se ne odluči drugačije.
