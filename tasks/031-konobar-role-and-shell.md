# 031 — Konobar (USER): zaštita admin API-ja i poseban interfejs
Tip: feature | Status: in-progress | Okruženje: DEV

## Cilj
Zahtev vlasnika (2026-12-15): USER (konobar) se prijavljuje na isti Login, ali dobija potpuno drugi interfejs (`/konobar`) i nema nikakav pristup admin delu. Ovo je osnova za feature „konobar slika vagu → čitanje sa slike → admin potvrđuje jednim klikom“.

Odluke vlasnika:
- Svi postojeći nalozi na PROD-u imaju ulogu `ADMIN`.
- Putanja je `/konobar`.
- Naloge za konobare za sada pravimo ručno (`POST /api/users`, uloga `USER`; samo admin).

## Zahvaćeno (fajlovi)
Backend:
- `Controllers/BeersController.cs`, `DailyReportsController.cs`, `RestockController.cs`: dodat `[Authorize(Roles = "ADMIN")]`. **Ranije nisu imali nikakvu zaštitu.**
- `Controllers/AnalyticsController.cs`: `[Authorize]` → `[Authorize(Roles = "ADMIN")]`.
- `Controllers/KonobarController.cs` (novo): `GET /api/konobar/me`, uloge USER i ADMIN.
- `DTOs/Konobar/KonobarMeDto.cs` (novo).
- Testovi: `RoleAccessTests.cs` (novo); `ProductionPipelineTests.cs` sada šalje ADMIN token.

Frontend:
- `src/utils/roles.js` (+ `roles.test.js`): uloga iz JWT-a, početna po ulozi, preusmeravanje posle prijave.
- `src/utils/tokenExpiry.js`: izdvojen `readTokenPayload`.
- `src/components/ProtectedRoute.jsx`: prop `roles`; pogrešna uloga ide na svoju početnu.
- `src/App.jsx`: sve admin rute su u `AdminOnly`. Ranije `/daily-reports`, `/daily-report/:id`, `/report-details` i `/clearing-snapshots` nisu tražile ni prijavu. Dodata je ruta `/konobar`.
- `src/pages/Login.jsx`: posle prijave konobar uvek ide na `/konobar`, a admin kao do sada.
- `src/components/Navbar.jsx`: konobar ne vidi admin linkove, a logo vodi na početnu po ulozi. Sređena je i stara lint greška (setState u effect-u).
- `src/components/BottomNav.jsx`: prikazuje se samo adminu i nikad na `/konobar`.
- `src/api/konobarApi.js`, `src/pages/konobar/KonobarHome.jsx` (novo): pozdrav i kartica „Slikaj vagu — Uskoro“.

## Testovi
- Backend: 129/129.
  - `RoleAccessTests` proverava da svaka akcija svakog kontrolera, osim `Auth` i `Konobar`, traži tačno `ADMIN`. Ovo hvata i buduće kontrolere.
  - Pravi HTTP zahtevi (baza se ne dira, lažan connection string):
    - admin endpointi: bez tokena 401, sa USER tokenom 403;
    - `/api/konobar/me`: 200 za USER i ADMIN, 401 bez tokena.
- Frontend: 59/59 (`npm test`), 9 novih testova za `roles.js`. Lint za izmenjene fajlove je čist, `npm run build` prolazi.

## Deploy (kad vlasnik odobri)
- Prvo backend, pa frontend. Stari frontend radi sa novim backendom za admina, jer svi admin pozivi već šalju token.
- Posle deploy-a: admin proverava Unos, Analitiku i brisanje. Zatim se napravi jedan USER nalog i proveri da vidi samo `/konobar`.

## Otvoreno
- [ ] Vlasnik: pregled UI-a (admin i konobar, telefon i računar).
- [x] Na DEV-u napravljen USER nalog `konobar` (id 3), 2026-12-15:
  - prijava 200, `/api/konobar/me` 200, admin endpoint 403;
  - prvi pokušaj je pao na `users_pkey`, jer sekvenca `users.id` na DEV-u zaostaje za postojećim redovima;
  - neuspeli pokušaj je pomerio sekvencu, a drugi je uspeo.
- [ ] Ceo tok proveriti u browseru.
- [ ] **PROD:** sekvenca `users.id` možda isto zaostaje. Ako pravljenje naloga vrati 500 sa `users_pkey`, treba podesiti sekvencu na `max(id)`, uz odobrenje vlasnika.
- [ ] `GET /api/auth/hash` je i dalje javan (backlog, čišćenje).
- [ ] Sledeći task: konobar bira pivo, slika vagu, slika se čuva, a admin dobija predlog za potvrdu.
