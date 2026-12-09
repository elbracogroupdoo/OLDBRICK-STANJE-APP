# 016 — Upozorenje: dan bez promene (nijedno pivo se nije pomerilo)
Tip: feature | Status: done | Okruženje: DEV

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
- **PROD provera (2026-12-09, samo SELECT):** u celoj 2026. samo je 25.10. dan u kom se ništa nije promenilo (14/14 piva).
- 13.11. nije pravi "nula" dan. Te dane je bila dopuna (Paulaner svetli +90, psenica +60, Kozel +30, Haineken +40, Tuborg +80). Kad se dopuna odbije, sva piva su na nuli osim Tuborg brojača +238 L, a tu anomaliju hvata 015. Zato 016 za taj dan ne upozorava, jer jedno pivo jeste promenjeno.
- "Juče" vrednosti već sadrže dopunu, popis i Pranje (isti izvor kao 013/015). Tačka 2 iz plana radi sama od sebe.
- Prazno polje = "isto kao juče", jer backend tada prepisuje jučerašnju vrednost.

## Urađeno
- Novo: `src/utils/dayCheck.js` (`isNoChangeDay`, `NO_CHANGE_TEXT`) i `src/utils/dayCheck.test.js` (8 testova: 25.10., jedno pivo različito, prazna polja, 2 decimale, dopuna 13.11., multi-tap, novo pivo, prvi dan). `npm test` daje 28/28.
- `SaveDailyReportStates.jsx`: `confirmNoChangeDay()` posle provere brojača, pri unosu i pri izmeni. Samo potvrda, ništa se ne blokira.
- `npm run build` prolazi. Lint je bez novih poruka.
- Ručna provera u UI na DEV-u (vlasnik, 2026-12-09), nalog 23.11.: potvrda kad je sve isto kao juče, bez potvrde posle promene jedne vrednosti. OK. Nalog 23.11. je sačuvan.
