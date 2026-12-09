# 016 — Upozorenje: dan bez promene (nijedno pivo se nije pomerilo)
Tip: feature | Status: todo | Okruženje: DEV

## Cilj
Pri čuvanju dnevnog stanja upozoriti ako su sva piva identična juče (vaga 0 i POS 0). Potrošnja se tada ceo naredni dan nagomila, pa dnevni, nedeljni i "dani u nedelji" prikazi lažu.

Stvarni primeri (PROD):
- Nedelja 25.10.: sve isto kao subota (vaga 0, POS 0, izmerena samo kanta 1,6), ponedeljak 26.10.: vaga 265,1 / POS 318,5.
- Petak 13.11.: nula (kanta 2,10), subota 14.11.: 206 L. Obični petak oko 97 L (23.10.), pa 206 L verovatno znači petak + subota.

## Zahvaćeno (fajlovi)
- `frontend/.../src/components/SaveDailyReportStates.jsx` — provera pri čuvanju (potvrda kao u 013).
- Nova pomoćna funkcija u `src/utils/` + node test.
- Podaci "juče" po pivu (isti izvor kao u 013/015).

## Plan
1. Pravilo: za sva piva unesena vrednost == juče (uz toleranciju) → `window.confirm`: "Nijedno pivo se nije promenilo od juče. Da li je ovaj dan zaista bez potrošnje?"
2. Ne upozoravati za dan posle popisa ili restocka ako to menja stanje.
3. Preciznost: tačno poređenje nakon zaokruživanja na 2 decimale.

## Testovi
- Node test: sve isto → upozorenje; jedno pivo različito → bez; prazna polja → bez.

## Beleške / odluke
- Verovatno zatvoreni dani (npr. nedelja) su stvarni; upozorenje samo traži potvrdu, ne blokira.
- Kasnije u Analitici: označiti takve dane ("verovatno spojen sa narednim").
