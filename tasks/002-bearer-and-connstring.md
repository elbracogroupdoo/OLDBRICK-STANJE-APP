# 002 — Bearer razmak u httpClient.js + uklanjanje ispisa connection stringa
Tip: bug/chore | Status: done | Okruženje: DEV (baza se ne dotiče)

## Cilj
1. `httpClient.js` je slao `"Bearer" + token` (bez razmaka), pa ASP.NET JwtBearer nije prepoznavao token.
2. `Program.cs` je ispisivao ceo connection string (sa lozinkom) u konzolu/logove.

## Zahvaćeno (fajlovi)
- `frontend/OLDBRICK-STANJA-APP-FRONT/src/api/httpClient.js` — `"Bearer " + token`.
- `backend/.../Program.cs` — uklonjeno `Console.WriteLine(cs)` i `Console.WriteLine(">>> DefaultConnection ...")` sa promenljivom `connectionstring`. Ostao je ispis `Host/Port/DB/User/SSL` (bez lozinke), koristan za proveru DEV/PROD.

## Plan
Gotovo, videti izmene gore.

## Testovi
Nema test infrastrukture (vidi backlog). Provera: `npm run build`, `npm run lint`, `dotnet build`.

## Beleške / odluke
- `[Authorize]` postoji samo na `UsersController` (`Roles = "ADMIN"`). Ostali endpointi su otvoreni, zato bug nije bio vidljiv. Posle popravke ADMIN endpoint sa fronta počinje da prima token.
- Lozinka je u prošlosti mogla dospeti u logove na hostingu. Razmotriti rotaciju DB lozinke (odluka vlasnika).
- Preostalo iz backloga: `appsettings.json` ne sme da nosi PROD kredencijale.
