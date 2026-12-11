# 024 — Sesija traje dok se korisnik ne odjavi
Tip: feature | Status: gotovo (deploy 2026-12-10) | Okruženje: DEV

## Problem
Korisnik se stalno ponovo prijavljuje, a kad ode na Analitiku, sesija se prekine.

Uzrok: JWT je važio 2 sata (`Jwt:ExpireMinutes = 120`). Skoro svi endpointi su javni, pa Početna i Unos rade i sa isteklim tokenom i korisnik ništa ne primeti. Analitika (`[Authorize]`) vraća 401, a `httpClient.js` tada briše token, pa korisnik ispada iz aplikacije.

## Odluka vlasnika (2026-12-10)
Od dve ponuđene opcije, dugačak token (1 godina) ili automatsko produženje (30 dana uz obnovu i proveru da je nalog aktivan), izabran je **dugačak token**.

## Rešenje
- `appsettings.json`: `Jwt:ExpireMinutes` = **525600** (365 dana). Kod se ne menja; `TokenService` već čita trajanje iz podešavanja.
- `appsettings.json` je u `.gitignore`, pa ova vrednost **nije u git-u**. Na drugom računaru treba je ponovo postaviti. Može se zadati i varijablom `Jwt__ExpireMinutes` u MonsterASP panelu.

## Posledice (prihvaćeno)
- Izgubljen ili ukraden telefon ostaje prijavljen do godinu dana. Deaktiviran nalog (`is_active = false`) i dalje radi sa postojećim tokenom.
- Jedini način da se svi tokeni ponište je promena `Jwt__Key` u panelu, pa restart. To odjavljuje sve korisnike.
- Korisnici prijavljeni pre deploy-a imaju stari token od 2 sata. Posle deploy-a se prijave još jednom, i onda važi godinu dana.

## Testovi
- `TokenExpiryTests.cs` (2): token traje onoliko koliko piše u podešavanju (365 dana, odnosno 2 sata). Ukupno 110/110.
- Ručno: lokalna prijava daje token koji ističe 10.12.2027 (365 dana).
- Folder za publish ponovo napravljen; `appsettings.json` u njemu ima 525600, a connection string i ključ su prazni.

## Otvoreno
- [ ] Posle deploy-a: prijaviti se na PROD-u, otići na Analitiku i proveriti da korisnik i sutradan ostaje prijavljen.
