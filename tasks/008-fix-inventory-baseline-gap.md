# 008 — Popravka nalaza #3: isto pravilo za popis kod rupe u datumima
Tip: bug | Status: done | Okruženje: lokalno (InMemory testovi); DEV/PROD se ne dotiču

## Cilj
Prikaz dana, ukupna potrošnja i manjak su tražili popis samo od kalendarskog juče, a dnevni račun (`CalculateAndSaveAsync`) poslednji popis pre tog dana. Kad između popisa i sledećeg naloga postoji dan bez naloga, start se razlikovao (npr. kesa: POS start 480 umesto 500, lažni manjak −20). Vidi [003](003-business-logic-audit.md) #3.

## Zahvaćeno (fajlovi)
- `backend/.../Services/BeerServices/ProsutoService.cs`: nova privatna `FindBaselineResetAsync(reportDate)`; `GetAllStatesByIdNaloga` i `CalcProsutoForPotrosnjaVagaAndPos` je koriste umesto prozora "kalendarsko juče". `CalculateAndSaveAsync` nije menjan.
- Testovi: `KnownFindingsTests.Nalaz3_...` (skinut `Skip`), novi `InventoryBaselineTests.cs`.

## Pravilo
Poslednji popis PRE tog dana važi samo ako je prethodni nalog na dan popisa ili pre njega. Ako postoji noviji prethodni nalog, njegov kraj dana je start. Isto kao u `CalculateAndSaveAsync`, `UpsertForReportAsync` i `GetDayBeforeStates`.

## Produkcija
- Sačuvani dnevni totali (`TotalProsuto`) se ne menjaju (`CalculateAndSaveAsync` nije dirnut).
- **Prikaz starih dana koji dolaze posle popisa i rupe u datumima će se promeniti** (računa se uživo) i slagaće se sa sačuvanim totalom.
- Sačuvani `DailyBeerShortage` tih starih dana ostaje dok se dan ne preračuna (izmena ili preračun lanca). Masovna ispravka nije rađena.

## Testovi
`dotnet test` (rešenje): **43 prolazi, 0 preskočeno, 0 pada.** Novi: rupa posle popisa (Bure i Kesa, sve tri putanje), manjak se slaže sa totalom, bez rupe isto kao ranije, popis ranije sa nalogom između, bez popisa.

## Beleške / odluke
- Odluka vlasnika (iz plana 004): važi poslednji popis pre tog dana.
- Ovim su zatvoreni svi nalazi iz 003 koji su imali testove (#1, #3, #4, #6).
