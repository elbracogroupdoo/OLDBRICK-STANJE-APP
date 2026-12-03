# 004 — Backend test infrastruktura + testovi za poslovnu logiku
Tip: test | Status: done (koraci 1–3; popravke su 005+) | Okruženje: lokalno, bez baze (EF InMemory). DEV/PROD se ne dotiču.

## Rezultat
`dotnet test` (rešenje): **18 prolazi, 4 preskočena, 0 pada.** Test projekat: `backend/OLDBRICK-STANJE-ARTIKALA-APP/OLDBRICK-STANJE-ARTIKALA-APP.Tests/` (`TestEnv.cs` helper, `ProsutoCalculationTests.cs`, `RestockAndInventoryTests.cs`, `KnownFindingsTests.cs`). Kod aplikacije nije menjan.
- **Karakterizacioni testovi (18, zeleni):** formule Bure/Kesa/Kafa, neto zbir, kafa van totala, start bez prethodnog/novo pivo, snapshot dopune, čišćenje, popis (ručni POS za kesu), višetočilačka kesa i smanjenje 2 → 1, nepoznat tip, izmena stanja, dopuna Bure/Kesa, popis, kopiranje juče pri unosu.
- **Nalazi 1, 3, 4, 6 (4, preskočeni):** pre stavljanja `Skip` pokrenuti su i **svi su pali iz predviđenih razloga**, što potvrđuje audit na stvarnom kodu: #1 potrošnja −5 umesto 0, #3 start POS 480 umesto 500, #4 `ProsutoJednogPiva` 0 umesto 2, #6 `TotalProsuto` ostaje −20 umesto −40. Kad se nalaz popravi, skine se `Skip` sa tog testa.
- Napomena o znaku: u primeru #4 `TotalProsuto` je −2, a `ProsutoJednogPiva` treba da bude +2 (apsolutna vrednost).

## Cilj
1. Postaviti xUnit test projekat za backend.
2. Zaključati postojeće (ispravno) ponašanje karakterizacionim testovima, kao mrežu sigurnosti pre bilo kakvih popravki.
3. Reprodukovati nalaze 1, 3, 4 i 6 iz [003](003-business-logic-audit.md) testovima koji su "preskočeni" dok se ne odluči šta je ispravno ponašanje.

## Polazno stanje (provereno)
- Jedan projekat, `net8.0`, rešenje `backend/OLDBRICK-STANJE-ARTIKALA-APP/OLDBRICK-STANJE-ARTIKALA-APP.sln`. EF Core i Npgsql paketi su `9.0.1`.
- Test projekta nema. Docker nije instaliran, pa Testcontainers (pravi Postgres) trenutno nije opcija.
- Servisi primaju `AppDbContext` kroz konstruktor, pa se mogu praviti ručno, bez DI-ja: `ProsutoService(ctx, TapBaselineService)`, `BeerService(ctx, prosuto)`, `DailyReportService(ctx, prosuto, taps)`, `DailyBeerStateService(ctx, prosuto, dailyReport, beer)`, `RestockService(ctx)`. Kod aplikacije se ne menja.

## Izbor baze za testove: EF InMemory
- SQLite je odbačen: `HasDefaultValueSql("now()")` u modelu ne postoji u SQLite-u.
- Pravi Postgres (Testcontainers) je odbačen dok nema Dockera. DEV Supabase je odbačen jer bi testovi pisali u zajedničku bazu.
- **Ograničenja InMemory koja moramo da obuhvatimo u test helperu:**
  - Transakcije se ne podržavaju. Servisi zovu `BeginTransactionAsync`, pa se u opcijama ignoriše `InMemoryEventId.TransactionIgnoredWarning`.
  - Unique indeksi i CHECK ograničenja se ne primenjuju.
  - `DEFAULT now()` i `ValueGeneratedOnAddOrUpdate` se ne izvršavaju. Test helper ručno postavlja `CreatedAt`/`UpdatedAt` (inače snapshot sortiranja imaju iste vrednosti).
  - Zato ovi testovi **ne proveravaju** šemu, indekse ni SQL prevođenje. Pokrivaju samo poslovnu logiku.

## Zahvaćeno (fajlovi)
- Novi: `backend/OLDBRICK-STANJE-ARTIKALA-APP/OLDBRICK-STANJE-ARTIKALA-APP.Tests/` (`.csproj`, `TestDb.cs` helper, `*Tests.cs`).
- Menja se samo `.sln` (dodavanje test projekta). Postojeći kod aplikacije se ne dira.
- Paketi test projekta: `xunit`, `xunit.runner.visualstudio`, `Microsoft.NET.Test.Sdk`, `Microsoft.EntityFrameworkCore.InMemory 9.0.1` (ista verzija kao EF u aplikaciji). `ProjectReference` na API projekat.

## Plan (po koracima)
1. **Skelet:** test projekat + `TestDb.Create()` (InMemory, ignoriše transakcije) + builder-i za podatke (`AddBeer(tip, brojTocilica)`, `AddReport(datum)`, `AddState(...)`, `AddReset(...)`, `AddSnapshot(...)`, `AddCleaning(...)`). Jedan "dim" test da se vidi da sve radi (`dotnet test`).
2. **Karakterizacioni testovi (trenutno ponašanje, mora biti zeleno):**
   - Formule potrošnje: Bure/Kafa (`start − end`), Kesa (`end − start` za vagu, `start − end` za POS); nepoznat tip baca grešku.
   - `TotalProsuto` je neto zbir; kafa je van `TotalProsuto`/potrošnje.
   - Prioriteti starta: snapshot dopune → prethodni dan/popis → fallback `start = end`; čišćenje i točilice kao override.
   - Višetočilačka kesa: start po točilici, smanjenje 2 → 1 (primer: start 100, kraj 110, potrošnja 10).
   - Popis: baseline sledećeg dana, ručni POS za aktivnu kesu.
   - Dopuna (`AddQuantityBatchAsync`): Bure/Kafa dodaje na vagu i POS, Kesa samo na POS; kreira `Restock` zapis.
3. **Testovi za nalaze (napisani prema ispravnom ponašanju, označeni `[Fact(Skip = "003 #N — čeka odluku")]`):**
   - **#1 Izmena starijeg dana.** Dan 1: pivo A (Bure) vaga 100 / POS 100. Dan 2: A neunet, kopira se 100/100. Ispravka dana 1 na vagu 95 / POS 100. Očekivano: dan 2 za A nema potrošnju (0 i 0). Danas se vidi lažno odstupanje +5.
   - **#3 Rupa u datumima.** Nalozi D1 i D3 (D2 ne postoji), popis na D1 sa ručnim POS 500 za kesu (TAB3 POS 480). Očekivano: `CalculateAndSaveAsync` i `GetAllStatesByIdNaloga` daju isti start (500). Danas prva koristi popis, a druga TAB3.
   - **#4 `ProsutoJednogPiva` naspram `TotalProsuto`.** Dan 1: Bure 100/100. Dan 2 dopuna +50, kraj vaga 138 / POS 140. Očekivano: oba izračunavanja daju isto prosuto 2. Danas `CalculateAndSaveAsync` daje 2, a `RecalculateProsutoJednogPivaAsync` 0 (negativne delte se odsecaju).
   - **#6 Brisanje dopune.** Posle `DeleteRestockByIdAsync` očekuje se osvežen `TotalProsuto`, manjak i naredni nalozi. Danas ostaju stari.
4. **Dokumentovati rezultat** u ovom fajlu (koliko testova, šta je preskočeno i zašto).

## Testovi
Izvršavanje: `dotnet test` u `backend/OLDBRICK-STANJE-ARTIKALA-APP/`. Cilj posle koraka 2 je sve zeleno, a preskočeni testovi iz koraka 3 su jasno vidljivi u izveštaju. Ništa se ne pokreće protiv baze, a backend se ne startuje.

## Odluke vlasnika (potvrđeno)
- **#1:** pivo koje taj dan nije uneto ima potrošnju 0 i posle ispravke juče.
- **#3:** ispravan popis je **poslednji popis pre tog dana** (kao u `CalculateAndSaveAsync`), ne kalendarsko juče.
- **#4:** `ProsutoJednogPiva` treba da koristi istu logiku starta kao `CalculateAndSaveAsync`.
- **#6:** brisanje dopune treba da preračuna dan (prosuto, manjak, naredni nalozi), kao dodavanje.

Testovi za ove nalaze ostaju `Skip` dok se ne urade popravke (taskovi 005+), da build ostane zelen. Skip razlog upućuje na odluku iz ove sekcije.

## Beleške / odluke
- Branch: `development`. Commit/push samo na zahtev.
- Popravke aplikacije su posebni taskovi (005+), tek posle ovih testova.
