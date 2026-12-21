# 029 — Analitika i dalje javlja "Sesija je istekla"
Tip: bug | Status: na PROD-u (deploy 2026-12-14), čeka proveru | Okruženje: DEV

## Problem
Posle task-a [024](024-long-session.md) (token traje godinu dana) korisnik se i dalje žali da mu sesija istekne kad otvori Analitiku.

## Analiza
- Poruku "Sesija je istekla. Prijavi se ponovo." prikazuje samo Analitika, i to kad backend vrati 401. Token tada **postoji** u browseru (bez tokena `ProtectedRoute` odmah vodi na prijavu), ali ga backend odbija.
- Početna i Unos ne proveravaju token na backendu, pa istekao token tamo radi. Korisnik ništa ne primeti dok ne ode na Analitiku.
- Lokalni `appsettings.json` i publish folder imaju `ExpireMinutes = 525600`. Šta je **na serveru**, odavde ne može da se proveri.
- Verovatan uzrok: ako na serveru `Jwt:ExpireMinutes` fali (npr. `appsettings.json` nije otpremljen ili je stari bez te vrednosti), `JwtSettings.ExpireMinutes` je 0. Token tada ističe istog trenutka kad je izdat (`ClockSkew = 0`). Prijava prolazi, a Analitika uvek vraća 401. Druga mogućnost je stari token od 2 sata, izdat pre deploy-a 024.
- Problem u UI: posle 401 token se briše, ali korisnik ostaje na Analitici sa crvenom porukom, a Navbar i dalje pokazuje "Odjavi se". To je slepa ulica.

## Rešenje
Backend:
- `JwtSettings.EffectiveExpireMinutes`: ako je `ExpireMinutes` ≤ 0 (fali u podešavanjima), token važi `DefaultExpireMinutes` = 525600 (godinu dana). `TokenService` koristi tu vrednost. Ako je vrednost postavljena (npr. `Jwt__ExpireMinutes` u panelu), i dalje važi ona.

Frontend:
- `src/utils/tokenExpiry.js`: čita `exp` iz JWT-a (bez provere potpisa, to radi backend).
- `ProtectedRoute`: istekao token se briše i korisnik ide na prijavu, sa adresom stranice sa koje je krenuo.
- `Analytics.jsx`: 401 sa backenda → prijava (umesto crvene poruke), pa nazad na Analitiku.
- `Login.jsx`: posle prijave vraća korisnika na stranicu sa koje je došao (samo interne putanje), inače na Početnu.
- `httpClient.js`: posle 401 šalje `auth-changed`, pa Navbar odmah prikazuje "Prijavljivanje".

## Testovi
- Backend: `TokenExpiryTests.Bez_podesavanja_token_vazi_godinu_dana` (0 i -5 → 365 dana). Ukupno 112/112.
- Frontend: `tokenExpiry.test.js` (6): exp, istekao/važeći token, exp = trenutak izdavanja, base64url, nečitljiv token. Ukupno 50/50.
- `npm run build` prolazi, lint čist za izmenjene fajlove.
- Ručno u browseru nije provereno (treba DEV nalog).

## Provera na PROD-u (vlasnik)
Pre deploy-a, da se potvrdi uzrok: na PROD sajtu, prijavljen, DevTools → Console:
```js
new Date(JSON.parse(atob(localStorage.token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).exp * 1000)
```
- Datum za oko godinu dana → token je dobar; 401 dolazi iz drugog razloga. Onda u Network tabu pogledati header `WWW-Authenticate` u 401 odgovoru (`invalid_token`, opis greške).
- Datum = vreme prijave → na serveru fali `Jwt:ExpireMinutes`. Rešava ga ovaj deploy, ili odmah varijabla `Jwt__ExpireMinutes = 525600` u MonsterASP panelu + restart.
- Datum = prijava + 2h → na serveru je stara vrednost 120 (stari `appsettings.json` ili varijabla). Postaviti `Jwt__ExpireMinutes = 525600`.

## Otvoreno
- [ ] Vlasnik: provera iznad na PROD-u. Pre deploy-a nije urađena, pa uzrok nije potvrđen.
- [x] Deploy (2026-12-14): frontend preko `main` na origin1 (Vercel); backend publish otpremljen na MonsterASP, aplikacija restartovana.
- [x] Varijabla `Jwt__ExpireMinutes = 525600` dodata u MonsterASP panelu (2026-12-14), pa trajanje više ne zavisi od `appsettings.json`.
- [x] Posle deploy-a: odjava + prijava na PROD-u, `exp` iz konzole = 14.12.2027 08:51 (2026-12-14). Token na PROD-u traje godinu dana.
- [ ] Analitika radi i sutradan bez nove prijave; korisnik koji se žalio treba jednom da se odjavi i prijavi.
