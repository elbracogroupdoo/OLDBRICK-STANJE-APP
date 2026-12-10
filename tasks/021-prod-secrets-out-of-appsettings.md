# 021 — PROD kredencijali van `appsettings.json`
Tip: chore (bezbednost) | Status: gotovo (ostaje provera posle sledećeg deploy-a) | Okruženje: DEV + hosting

## Problem
`appsettings.json` lokalno nosi PROD connection string i PROD JWT ključ. Development radi samo zato što `appsettings.Development.json` pregazi connection string. Sve što se pokrene **bez** Development okruženja ide na PROD: `dotnet ef ...` (podrazumevano Production), pokretanje dll-a ili publish foldera, `dotnet run --no-launch-profile`. U `appsettings.Development.json` postoji i zakomentarisan PROD connection string; ako se slučajno otkomentariše, i Development ide na PROD.

## Rešenje
1. **Provera pri pokretanju** (`Security/StartupConfigGuard.cs`, poziva se na početku `Program.cs`). Backend odbija da se pokrene ako:
   - nema connection stringa;
   - je okruženje Development, a connection string sadrži PROD ref (`jhyfrkxlqc`);
   - nema `Jwt:Key` ili je kraći od 32 bajta (HmacSha256).
   Poruka greške ne sadrži vrednosti, samo šta fali i gde se podešava.
2. **DEV JWT ključ** u `appsettings.Development.json`: nov, nasumičan, nije PROD. Lokalni tokeni posle ove izmene ne važe, pa se lokalno treba ponovo prijaviti.
3. **PROD vrednosti u varijablama okruženja na runasp.net** (Control Panel → sajt → Scripting → Environment variables → Add → Restart application). Te varijable nisu deo fajlova koji se deploy-uju, pa ih publish ne briše.
   - `ConnectionStrings__DefaultConnection` = trenutni PROD connection string
   - `Jwt__Key` = **isti** PROD ključ kao sada (drugačiji ključ = svi korisnici moraju ponovo da se prijave)
   - `ASPNETCORE_ENVIRONMENT` = `Production` (već je podrazumevano; ne stavljati Development na javni sajt)
4. **Tek kad PROD radi sa varijablama:** u lokalnom `appsettings.json` isprazniti `ConnectionStrings:DefaultConnection` i `Jwt:Key` (ostaju prazni stringovi, struktura ista) i obrisati zakomentarisan PROD string iz `appsettings.Development.json`. Posle toga lokalno ne postoji PROD lozinka. Pokretanje bez Development okruženja odmah javlja grešku.

## Redosled (važno)
Korak 3 mora pre koraka 4 i pre sledećeg deploy-a. Inače publish odnese prazan `appsettings.json`, a na serveru nema varijabli, pa PROD backend ne bi hteo da se pokrene. To bi se videlo odmah, poruka kaže šta fali, ali bi PROD stajao dok se varijable ne dodaju.

## Urađeno
- `StartupConfigGuard` + `StartupConfigGuardTests.cs` (10 slučajeva). Ukupno 103/103.
- Ručno provereno: Development + lažan string sa PROD ref-om → backend se ne pokreće; prazna konfiguracija → obe greške. Normalan Development start → DEV baza, port 7073.
- DEV `Jwt:Key` dodat u `appsettings.Development.json`.

## Otvoreno
- [x] Vlasnik: varijable na runasp.net + restart AppPool-a; PROD radi (2026-12-10).
- [x] Lokalni `appsettings.json`: `ConnectionStrings:DefaultConnection` i `Jwt:Key` ispražnjeni. Iz `appsettings.Development.json` obrisan zakomentarisan PROD string. Obrisane i stare kopije iz `bin/` i `obj/`, koje build ponovo pravi iz izvora. U projektu više nema PROD ref-a. Lokalni backend posle toga radi (Development, DEV baza, `/health` 200).
- [ ] Vlasnik: posle prvog sledećeg deploy-a proveriti da PROD i dalje radi. Deploy odnosi prazan `appsettings.json`, a vrednosti dolaze iz varijabli.
- [ ] Folder za publish (`D:\DOKUMENTA COA\OLD BRICK STANJA APP publishing`, van repoa) još ima staru kopiju sa PROD vrednostima. Sledeći publish je pregazi; može se i ranije obrisati ručno.

## Napomene
- Na server se deploy-uje i `appsettings.Development.json` (DEV string i DEV JWT ključ). Na PROD-u se ne koristi, jer je okruženje Production, ali bi bilo čistije da se ne objavljuje. Kandidat za mali task: u `.csproj` isključiti taj fajl iz publish-a.
- Lokalno se treba ponovo prijaviti. Stari token u browseru je potpisan PROD ključem i lokalni backend ga sada odbija (401 na Analitici).

## Van opsega (zapaženo)
- `Program.cs` uvek koristi `UseDeveloperExceptionPage()` i Swagger, i na PROD-u. Detaljne greške mogu da otkriju delove koda. Kandidat za poseban task.
- Rotacija PROD DB lozinke (backlog, sekcija "Za čišćenje") je zgodna baš uz ovaj korak: nova lozinka ide samo u varijablu na hostingu.
