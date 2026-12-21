# 033 — Popravka nalaza #2: kopija dopune prati ispravku prethodnog dana
Tip: bug | Status: done (čeka deploy) | Okruženje: lokalno (InMemory testovi); DEV/PROD se ne dotiču

## Cilj
Dopuna (`AddQuantityBatchAsync`) pravi `DailyRestockSnapshot` za **sva** piva: start dana = juče (popis tog dana, inače stanje) + dopuna. Ta kopija ima najviši prioritet kao start (`ProsutoService`, `GetDayBeforeStates`). Kad se juče kasnije ispravi, kopija je ostajala stara, pa je preračun lanca radio sa pogrešnim startom. Vidi [003](003-business-logic-audit.md) #2 (ostavljeno za posebnu popravku u [005](005-fix-carried-values.md)).

## Slučaj sa produkcije
Paulaner svetli: 17.12.2026 upisano 70,9 umesto 69,9. Dana 19.12 u 07:52 uneta je dopuna za 18.12 (drugo pivo; kopija za Paulaner 70,9 / 74,3, dodato 0). Kasnije je 17.12 ispravljen na 69,9, ali je 18.12 ostao start 70,9 i odstupanje −1,70 umesto −0,70. Proveren je PROD upitom koji samo čita (korisnik ga je pokrenuo): nema popisa 16–19.12, kopija postoji.

## Zahvaćeno (fajlovi)
- `backend/.../Services/BeerServices/DailyBeerStateService.cs`:
  - nova privatna `RebaseRestockSnapshotsAsync(sourceId, beerIds)`: kopije čiji je `SourceIdNaloga` = izmenjeni dan ponovo se računaju istim pravilom kao pri pravljenju. Bure/Kafa: vaga i POS = juče + `AddedQuantity`; Kesa: vaga = juče, POS = juče + `AddedQuantity`. Ako je izvorni dan imao popis, osnova je popis (ne menja se). Bez izvora ili nepoznat tip, kopija se ne dira.
  - `UpdateStatesAndRecalculateAsync`: poziva je posle upisa izmene, a pre preračuna dana i lanca.
  - `PropagateCarriedValuesAsync`: poziva je i za dan čija je kopija stanja povučena (kopija dopune dva dana kasnije).
- Testovi: novi `RestockSnapshotRebaseTests.cs` (5).

## Ponašanje
- `AddedQuantity` se ne menja (dopuna ostaje ista), menja se samo osnova (juče).
- Kopija se menja samo za piva koja su izmenjena (ili povučena kao kopija).
- Brisanje dopune (`RestockService`) radi kao i pre: oduzima količinu od kopije.

## Produkcija
Postojeći pogrešni podaci se ne menjaju sami. Posle deploya backenda: otvoriti 17.12, ponovo sačuvati izmenu (Paulaner 69,9). Kopija za 18.12 dobija 69,9, a 18.12 i svi naredni dani se preračunaju. Bez SQL-a i bez migracije. Frontend se ne menja.

## Testovi
`dotnet test`: 136 prolazi, 0 pada. Pre popravke 4 od 5 novih testova su padala (popis-test prolazi i pre, jer tad kopija ne treba da se menja).

## Beleške / odluke
- Nije pokriveno: popis koji se naknadno upiše na dan X posle dopune na X+1 (kopija i dalje ima staro stanje). Retko; po potrebi posebno.
