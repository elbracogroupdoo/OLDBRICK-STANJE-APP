# 014 — Popis: neaktivna kesa ne sme dobiti POS = brojač
Tip: bug | Status: done | Okruženje: DEV (PROD samo čitanje preko `supabase-prod` MCP)

## Cilj
Kod popisa (`CreateInventoryDate`) neaktivna kesa dobija `popis_pos = brojač` (litre se mešaju sa brojačem).
Posledice:
- "Šta je popis ispravio" u Analitici prikazuje besmislen iznos.
- Od sledećeg dana POS te kese u stanju je jednak brojaču. Kad se kesa vrati u prodaju i unese pravi POS (~12 L), potrošnja tog dana ispadne ~2077 L (isti obrazac kao 26.08.).

Stvarni primeri (PROD, pročitano):
- Popis 03.09.: Blank (neaktivna kesa), brojač 2089,73, POS u stanju 12,85, `popis_pos` 2089,73 → "korekcija" +2076,88 L. Od 04.09. POS Blank-a = 2089,73.
- Popis 03.05.: Lav (neaktivna kesa), POS u stanju 0,00, `popis_pos` 218,83 (= brojač) → +218,83 L.
- Aktivne kese (Tuborg, Haineken) rade ispravno: tražen ručni POS, korekcija stvarna (−21,50 / −13,10 L).

## Zahvaćeno (fajlovi)
- `backend/.../Services/DailyReports/DailyReportService.cs` — `CreateInventoryDate`, grana `else { posSnapshot = izmerenoSnapshot; }` za `tip == "kesa" && !isActive`.
- Verovatno i mesto gde se popis primenjuje kao baza za sledeći dan (`ProsutoService.FindBaselineResetAsync`, `DailyBeerStateService`) i `AnalyticsService.GetInventoryDifferencesAsync`.
- Testovi: `RestockAndInventoryTests`, `InventoryBaselineTests`, `AnalyticsTests`.

## Plan
1. Pročitati sve tokove koji koriste `popis_pos` i `popis_izmereno` za kesu (potrošnja posle popisa, analitika).
2. Za neaktivnu kesu: `posSnapshot` = POS iz stanja tog dana (ili 0/null ako ga nema), ne brojač. Dogovoriti sa vlasnikom: alternativa je da se neaktivna kesa isključi iz stavki popisa.
3. Test koji reprodukuje (neaktivna kesa, POS 12,85, brojač 2089,73 → popis_pos 12,85, razlika 0), pa popravka.
4. Posebno odlučiti o postojećim redovima na PROD-u (Blank 03.09., Lav 03.05. i dani posle) — vidi 018. Kod se menja samo unapred.

## Testovi
- Novi test u `RestockAndInventoryTests` / `InventoryBaselineTests`.
- Analitika: popis sa neaktivnom kesom ne sme dati veliku "korekciju".

## Beleške / odluke
- Danas Blank nije u prodaji, pa nema štete u računu; rizik je pri povratku u prodaju.
- Pre izmene proveriti kako popis dalje utiče na dane posle njega (baseline pravilo iz 008).
- **Odluka (2026-12-08, vlasnik): opcija A.** Neaktivna kesa ostaje na popisu, `pos_snapshot` = `StanjeUProgramu` iz stanja tog dana.
- Svi tokovi posle popisa (`DailyBeerStateService` baseProgram, `ProsutoService` resetMap, `AnalyticsService` start POS i razlika) čitaju `PosSnapshot`, pa je bilo dovoljno ispraviti samo upis u `CreateInventoryDate`. Bure i aktivna kesa se ne menjaju.

## Urađeno
- `DailyReportService.CreateInventoryDate`: nova grana `else if (tip == "kesa")` → `posSnapshot = s.StanjeUProgramu`.
- Testovi u `RestockAndInventoryTests`:
  - `Popis_neaktivne_kese_zadrzava_pos_iz_stanja_a_ne_brojac`: snapshot 12,85, razlika u analitici 0.
  - `Posle_popisa_neaktivna_kesa_vracena_u_prodaju_nastavlja_od_pravog_pos`: sledeći dan POS = 12,85, ne 2089,73.
- Pre popravke oba testa su padala, posle nje prolaze. Ukupno 75/75 zelenih.
- Postojeći PROD redovi nisu dirani (vidi 018).
