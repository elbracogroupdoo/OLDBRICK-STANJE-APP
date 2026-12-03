# 005 — Popravka nalaza #1: kopije u narednim danima posle ispravke starijeg dana
Tip: bug | Status: done | Okruženje: lokalno (InMemory testovi); DEV/PROD se ne dotiču

## Cilj
Ispravka starijeg dana (`UpdateStatesAndRecalculateAsync`) više ne sme da pravi lažno odstupanje u narednim danima za pivo koje tog dana nije uneto. Vidi [003](003-business-logic-audit.md) #1.

## Zahvaćeno (fajlovi)
- `backend/.../Services/BeerServices/DailyBeerStateService.cs`: pamti stare vrednosti pre izmene, nova privatna `PropagateCarriedValuesAsync`, poziva se pre `RecalculateChainFromAsync`.
- Testovi: `KnownFindingsTests.Nalaz1_...` (skinut `Skip`), novi `CarriedValuesPropagationTests.cs`.

## Plan / ponašanje
Naredni dan se menja **samo ako mu je vrednost jednaka staroj vrednosti izvornog dana** (vaga, POS i svaka točilica posebno). Što je uneto drugačije, ostaje. Ide dan po dan unapred i staje kad nema više kopija. Bez promene baze.

## Produkcija
- Postojeća merenja i sačuvani podaci se **ne menjaju** i ne radi se nikakva masovna migracija.
- Promena važi samo od trenutka kad se neki raniji dan sledeći put izmeni.
- Ne rešava zamrznuti snapshot dopune (audit #2), to je posebna popravka.

## Testovi
`dotnet test` (rešenje): 24 prolazi, 3 preskočena (nalazi 3, 4, 6), 0 pada. Novi: kaskada kroz više dana, uneta vrednost ostaje, vaga i POS prate se posebno, kesa sa točilicama, izmena iste vrednosti ništa ne menja.

## Beleške / odluke
- Odluka vlasnika: ne dirati dosadašnje podatke na produkciji, a ubuduće se preračunava ispravno.
- Slučajno poklapanje uneta vrednost = stara vrednost izvora tretira se kao kopija (potrošnja 0 je u skladu sa odlukom).
