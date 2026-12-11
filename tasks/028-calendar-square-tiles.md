# 028 — Kalendar: kvadratići umesto krugova
Tip: ui | Status: done (na dev-u, čeka main) | Okruženje: DEV

## Cilj
Zahtev vlasnika (2026-12-11): datumi u kalendaru treba da budu kvadratići, a ne krugovi (025), sa malo razmaka između njih.

## Zahvaćeno (fajlovi)
- `src/components/Calendar.jsx`

## Urađeno
- Svaki datum je zaobljen kvadratić (`rounded-xl`), veličine 40 px na telefonu i 48 px na računaru.
- Kvadratić je centriran u svom polju, pa između njih ostaje razmak: oko 12 px vertikalno, a horizontalno zavisi od širine ekrana.
- I obični dani imaju blagu pozadinu (`bg-white/5`), da se vidi mreža kvadratića. Boje su iste kao pre:
  - izabran: žut;
  - nalog: zelen, sa tačkicom;
  - popis: plav;
  - danas: žuti okvir.
- Pokazatelj pri kreiranju naloga više nije krug, nego okvir kvadratića. SVG `path`:
  - počinje na sredini gornje ivice (12h) i ide u smeru kazaljke, preko zaobljenih uglova;
  - ima `pathLength=100`, pa je napredak direktno `dashoffset = 100 - progress`;
  - tempo je isti (`ringProgress`), a crven je ako kreiranje ne uspe.
- Oznake u legendi (Nalog, Popis, Danas) su takođe mali kvadratići.

## Testovi
- Tempo se nije menjao: `ringProgress.test.js` prolazi, frontend je 44/44.
- `npm run build` prolazi.
- Lint: `Calendar.jsx` ima iste 2 stare greške kao pre.

## Otvoreno
- [x] Vlasnik: pregledano, odobreno za dev (2026-12-11).
- [ ] Merge na main i provera na Vercel-u.
