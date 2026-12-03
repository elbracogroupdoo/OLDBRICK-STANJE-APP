# 006 — Popravka nalaza #6: brisanje dopune preračunava dan
Tip: bug | Status: done | Okruženje: lokalno (InMemory testovi); DEV/PROD se ne dotiču

## Cilj
`RestockService.DeleteRestockByIdAsync` je vraćao snapshot i brisao dopunu, ali nije preračunavao prosuto i manjak, pa su sačuvani brojevi dana ostajali stari. Vidi [003](003-business-logic-audit.md) #6.

## Zahvaćeno (fajlovi)
- `backend/.../Services/DailyReports/RestockService.cs`: konstruktor dobija `IProsutoService`, `IBeerService`, `IDailyReportService` (već registrovani u `Program.cs`). Posle brisanja, u istoj transakciji, za dan sa unetim stanjima: `RecalculateProsutoJednogPivaAsync`, `CalculateAndSaveAsync`, `SaveDailyBeerShortageAsync`.
- Testovi: `KnownFindingsTests.Nalaz6_...` (skinut `Skip`), novi `RestockDeleteTests.cs`, `TestEnv.cs` (novi konstruktor).

## Ponašanje
Dan čija se dopuna briše se odmah preračuna (primer: kesa, `TotalProsuto` −20 → −40, manjak isto). Ako dan još nema stanja, samo se vrati snapshot, bez preračuna. Naredni dani se **namerno ne preračunavaju** (njihov start dolazi iz kraja ovog dana, koji se ne menja), pa se njihovi sačuvani podaci ne diraju (test sa sentinel vrednošću).

## Produkcija
Menja se samo dan čija se dopuna briše, u trenutku brisanja. Postojeći podaci se ne menjaju, nema migracije.

## Testovi
`dotnet test` (rešenje): 28 prolazi, 2 preskočena (nalazi 3 i 4), 0 pada.

## Beleške / odluke
- `ProsutoJednogPiva` se i dalje računa formulom koja ne zna za dopunu (nalaz #4); ispravlja se posebno.
