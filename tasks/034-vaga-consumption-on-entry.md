# 034 — Potrošnja VAGA / BROJAČ pri unosu dnevnog stanja
Tip: feature | Status: done | Okruženje: DEV

## Cilj
U formi „Unesi dnevno stanje“ se uz svako pivo već vidi „Potrošnja POS“ (juče POS − danas POS).
Isto treba da se vidi i za vagu ili brojač, dok se kuca, pre čuvanja.

## Zahvaćeno (fajlovi)
- `frontend/.../src/utils/counterCheck.js` — nova `scaleConsumption()`
- `frontend/.../src/utils/counterCheck.test.js` — 5 testova
- `frontend/.../src/components/SaveDailyReportStates.jsx` — prikaz „Potrošnja VAGA/BROJAČ“ levo, „Potrošnja POS“ desno

## Plan
Formula je ista kao u `ProsutoService` (dnevni obračun):
- Bure / Kafa: juče vaga − danas vaga
- Kesa: danas brojač − juče brojač; više točilica = zbir po točilicama (dok sve nisu unete prikazuje se „—“)

„Juče“ vrednosti dolaze iz `GET /api/dailyreports/{id}/day-before-states`, koji već uračunava
dopunu (restock snapshot), Pranje (cleaning snapshot) i početne brojače točilica. Backend se ne menja.

## Testovi
- `npm test`: 148 prolazi, 0 pada (3 TODO testa skenera iz 032).
- `npm run build` prolazi; lint bez novih grešaka (12 starih u `SaveDailyReportStates.jsx`).
- [x] Vlasnik proverio u UI na DEV-u (23.12.2026.).

## Beleške / odluke
- Iznos se samo prikazuje, ništa se ne čuva. Konačan obračun i dalje radi backend.
