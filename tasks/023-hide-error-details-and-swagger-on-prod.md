# 023 — Bez detaljnih grešaka i Swagger-a na PROD-u
Tip: chore (bezbednost) | Status: gotovo (provereno na PROD-u 2026-12-10) | Okruženje: DEV

## Problem
`Program.cs` je uvek uključivao `UseDeveloperExceptionPage()` i Swagger, pa i na PROD-u:
- Neočekivana greška vraćala je spolja tip greške, poruku, stack trace (fajlovi, klase, putanje) i zaglavlja zahteva.
- `/swagger` je svakome prikazivao spisak svih endpointa i mogućnost da ih isproba. Većina endpointa je javna (zaštita je poseban task).

## Odluka vlasnika (2026-12-10)
Swagger se na PROD-u ne koristi, pa radi samo lokalno, bez varijable za uključivanje.

## Rešenje
- **Development (lokalno):** sve kao pre, detaljne greške i Swagger.
- **Ostala okruženja (PROD):** `UseExceptionHandler` vraća 500 sa `{ "message": "Došlo je do greške na serveru." }`. Pun opis greške ASP.NET upisuje u log servera. Swagger se ne mapira (404).
- Poruke koje kontroleri sami vraćaju ("Pivo već postoji" i slično) se ne menjaju; ovo važi samo za neuhvaćene greške.
- **`AddBeerModal.jsx`:** ranije je u JSX direktno stavljao `err.response.data`. Kad je odgovor objekat (`{ message }` ili ASP.NET validacija), React je pucao. Sada prikazuje tekst odgovora, `message` ili `title`, a ako nijedno ne postoji, podrazumevanu poruku.

## Testovi
`ProductionPipelineTests.cs` (5), koristi `WebApplicationFactory` (novi paket `Microsoft.AspNetCore.Mvc.Testing` 8.0.22 u test projektu). Baza je namerno nedostupna (`127.0.0.1:1`), pa testovi ne diraju ni DEV ni PROD.
- Production: `/swagger` → 404; greška → 500 sa kratkom porukom, bez "Exception", stack trace-a i "Npgsql"; `/health` → 200.
- Development: Swagger → 200; greška sadrži detalje.

Ukupno 108/108.

Ručno: backend pokrenut u Production režimu sa nedostupnom bazom. `/swagger` → 404; greška → 500 JSON sa `Access-Control-Allow-Origin` za Vercel, pa frontend može da pročita poruku. U logu servera ostaje pun `NpgsqlException`.

## Otvoreno
- [x] Posle deploy-a proveriti `https://<backend>.runasp.net/swagger` (treba 404) i da aplikacija radi normalno.
