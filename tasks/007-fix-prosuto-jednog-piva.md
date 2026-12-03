# 007 — Popravka nalaza #4: ProsutoJednogPiva iz istog izvora kao dnevni total i manjak
Tip: bug | Status: done | Okruženje: lokalno (InMemory testovi); DEV/PROD se ne dotiču

## Cilj
Kolona `DailyBeerState.ProsutoJednogPiva` (TAB3) računala se na dva mesta dvema različitim formulama, koje su obe ignorisale dopunu, čišćenje, popis i točilice i tražile "prethodni" nalog po `IdNaloga`. Vidi [003](003-business-logic-audit.md) #4.

## Zahvaćeno (fajlovi)
- `backend/.../Services/DailyReports/DailyReportService.cs`: `RecalculateProsutoJednogPivaAsync` uzima vrednost iz `GetAllStatesByIdNaloga`.
- `backend/.../Services/BeerServices/ProsutoService.cs`: `CalculateAndUpdateProsutoForReportAsync` radi isto. Stara formula obrisana (127 linija manje).
- Testovi: `KnownFindingsTests.Nalaz4_...` (skinut `Skip`), novi `ProsutoJednogPivaTests.cs`.

## Ponašanje
`ProsutoJednogPiva = apsolutna vrednost negativnog odstupanja` (vaga veća od kucanog), inače 0, zaokruženo na 2 decimale (kao manjak). Za svako pivo je to suprotno od `DailyBeerShortage.Manjak`. Kafa je i dalje uračunata u ovu kolonu (kao i ranije).

## Produkcija
- Ništa se ne menja samo od sebe. Vrednosti se prepisuju samo u tokovima koji već pišu ovu kolonu (izmena dana, dopuna, brisanje dopune, preračun narednih dana posle izmene).
- Stari dani koji se nikad ne izmene ostaju kako jesu.
- Nalaz pri proveri koda: prvo snimanje dana iz fronta ne popunjava ovu kolonu (ostaje 0), a prikaz "prosuto po pivu" u `LastWeekReports.jsx` je zakomentarisan. Kolona se trenutno nigde ne prikazuje. Popunjavanje pri prvom snimanju nije dodato.

## Testovi
`dotnet test` (rešenje): 37 prolazi, 1 preskočen (nalaz #3), 0 pada. Novi: prosuto kad vaga > kucano, pozitivno odstupanje je 0, kesa, kafa, prvi nalog, putanja `calculate-prosuto-for-each-beer` sa dopunom, greška bez stanja, veza sa manjkom.

## Beleške / odluke
- Odluka vlasnika (iz plana 004): `ProsutoJednogPiva` koristi istu logiku starta kao dnevni račun.
- Zavisi od `GetAllStatesByIdNaloga`, pa će nalaz #3 (definicija popisa kod rupe u datumima) ispraviti i ovu kolonu.
