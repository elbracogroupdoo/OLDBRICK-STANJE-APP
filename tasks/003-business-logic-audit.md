# 003 — Analiza poslovne logike (nelogičnosti i rizici)
Tip: chore (analiza) | Status: done (analiza), popravke nisu započete | Okruženje: DEV (kod je samo čitan)

## Cilj
Pregled `ProsutoService`, `DailyBeerStateService`, `DailyReportService`, `TapBaselineService`, `RestockService`, `BeerService` i kontrolera. Tražene su nelogičnosti i rizike. Aplikacija radi u produkciji, pa većina nalaza su rizici koji se aktiviraju u posebnim situacijama (izmena starijeg dana, rupa u datumima, brisanje dopune), a ne bugovi vidljivi svaki dan. Ništa nije menjano.

## Zahvaćeno (fajlovi)
`backend/.../Services/BeerServices/{ProsutoService,DailyBeerStateService,TapBaselineService,BeerService}.cs`, `Services/DailyReports/{DailyReportService,RestockService}.cs`, `Controllers/{DailyReports,Restock,Beers}Controller.cs`.

## Odluke vlasnika (potvrđeno)
- `TotalProsuto` je **neto zbir** odstupanja (pozitivna poništavaju negativna). To je namerno.
- Kafa **ne ulazi** u `TotalProsuto`/potrošnju u TAB2. To je namerno (nalaz 5 se odnosi samo na neusklađenost drugih izračunavanja).

## Nalazi

### Najvažnije (mogu dati pogrešne brojeve)
1. **Izmena starijeg dana kvari sledeći.** `UpsertForReportAsync` kopira juče vrednosti u redove piva koja danas nisu unesena. Kad se juče ispravi (`UpdateStatesAndRecalculateAsync`), današnja kopija ostaje stara, a start se čita iz ispravljenog juče, pa nastaje izmišljena potrošnja/prosuto. `RecalculateChainFromAsync` osvežava samo totale, ne i kopije.
2. **Snapshot dopune se ne osvežava.** `DailyRestockSnapshot` je zamrznuta kopija jučerašnjeg stanja u trenutku dopune i ima najviši prioritet kao start (`ProsutoService` ~160–164). Kasnija izmena juče ga ne menja.
3. **Tri definicije "juče" za popis.** `CalculateAndSaveAsync` uzima poslednji popis ikad ranije. `GetAllStatesByIdNaloga` i `CalcProsutoForPotrosnjaVagaAndPos` uzimaju popis samo od kalendarskog `reportDate - 1`. `UpsertForReportAsync` i `GetDayBeforeStates` uzimaju datum prethodnog naloga. Kad nema naloga za neki dan, start se razlikuje, naročito za kesu (ručni POS iz popisa).
4. **`ProsutoJednogPiva` (TAB3) se računa drugačije od `TotalProsuto` (TAB2).** `RecalculateProsutoJednogPivaAsync` i `CalculateAndUpdateProsutoForReportAsync` ne koriste snapshot dopune, čišćenje, popis ni točilice, "prethodni" nalog traže po `IdNaloga` (ne po datumu), a prva funkcija odseca negativne delte na 0. Statistika "prosuto po pivu" se ne mora slagati sa dnevnim totalom.
5. **Kafa je van TAB2 totala, ali ne i drugde.** `DailyBeerShortage` (puni se iz `GetAllStatesByIdNaloga`) i `ProsutoJednogPiva` uključuju kafu. Zbir manjka od popisa i zbir TAB2 totala se zato ne moraju poklapati.
6. **Brisanje dopune ne preračunava ništa.** `DeleteRestockByIdAsync` menja snapshot, ali ne poziva ponovni račun prosutog, manjka ni lanca. `AddQuantityBatchAsync` to radi.
7. **Čišćenje + dopuna istog dana na istom pivu (Bure/Kafa).** Čišćenje zamenjuje `startVaga` brojačem, dok POS start zadržava dopunu, pa nastaje lažno odstupanje jednako dopuni. *Proveriti u praksi.*

### Srednje
8. **`CreateInventoryDate` nije u transakciji** (reset se snimi pre stavki; pad ostavlja prazan popis, a ponovni pokušaj javlja "već postoji"). Stavke popisa su kopija stanja i ne osvežavaju se kad se taj dan ispravi. Popis ne poziva `RecalculateChainFromAsync` ako naredni nalog već postoji.
9. **Tip merenja nije validiran pri kreiranju piva** (`BeerService.CreateAsync`). Pogrešno ukucan tip ruši računanje svakog dana u kome se pivo pojavi.
10. **`CalculateAndSaveProsutoRazlikaAsync`:** provera `TotalProsuto == null` je uvek `false` (CS0472), pa poruka "Pokrenite prvo calculate_prosuto" ne može da se pojavi. Razlika je `kanta - TotalProsuto`. *Proveriti znak u frontu* (`odstupanje = pos - vaga`, prosuto je negativno).
11. **`UpdateStatesAndRecalculateAsync` ne osvežava manjak za izmenjen dan** (samo za naredne dane u lancu). To mora da pozove front preko `BeersController`.
12. **`AddQuantityAsync` (PATCH `.../states/{idPiva}/add`)** menja TAB3 direktno, bez `Restock` zapisa, snapshota i preračuna, i dodaje na brojač kod kese. *Proveriti da li ga front koristi.*

### Informativno
- `DeleteReportAsync` ne briše `DailyCleaningSnapshots`, ali FK u DEV bazi ima `ON DELETE CASCADE`, pa brisanje prolazi (provereno).
- `CreateByDateAsync` ne validira datum (budući datum, nalog unazad). Nalog unazad kvari logike koje traže "prethodni" po `IdNaloga` i ne pokreće ponovni račun lanca.
- `TotalPotrosenoProgram` se ne zaokružuje kao ostali totali. `Console.WriteLine` debug ispisi u servisima, i tri skoro identične kopije baseline logike (komentar u `ProsutoService` ~679–681 to priznaje).

## Otvoreno pitanje
- **Točilice, smanjenje 2 → 1** (`TapBaselineService` linija 127), niskorizično: ekran "juče" prikazuje samo točilicu 1, pa ako se taj dan unese brojač preostale točilice, računica je tačna (npr. start 100, kraj 110, potrošnja 10). Greška nastaje samo ako se unese zbir starih brojača. Potrošnja ukinute točilice 2 tog dana se ne računa. **Zatvoreno:** vlasnik potvrđuje da se kuca samo brojač preostale točilice i da se broj točilica menja pre unosa novog dana (ne usred dana), pa nema problema.

## Plan
Ništa se ne popravlja dok nema testova. Redosled: (1) testovi koji reprodukuju nalaze 1, 3, 4 i 6, (2) zatim popravke, verovatno jedna zajednička funkcija "start dana za pivo" umesto tri kopije.

## Testovi
Nema test infrastrukture (vidi backlog). Prvi korak je njeno postavljanje.

## Beleške / odluke
- Nalozi se vežu na tabele u DEV bazi; za testove koristiti DEV ili InMemory, nikad PROD.
