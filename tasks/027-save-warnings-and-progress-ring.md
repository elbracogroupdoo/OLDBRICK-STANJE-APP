# 027 — Upozorenja pri čuvanju u prozoru i krug sa kvačicom pri upisu
Tip: ui | Status: done (na dev-u, čeka main) | Okruženje: DEV

## Cilj
Zahtev vlasnika (2026-12-11):
1. Upozorenja pri čuvanju dnevnog stanja treba da budu prozor u stilu aplikacije, kao kod brisanja (026), a ne `window.confirm`.
2. Pri upisu stanja korisnik treba da vidi da se upis izvršava: zeleni krug koji se puni od 12h u smeru kazaljke (kao pri kreiranju naloga u kalendaru), a na kraju kvačica koja kratko pulsira.

## Zahvaćeno (fajlovi)
- `src/components/ui/ConfirmModal.jsx`:
  - nova varijanta `variant="warning"`: žuta ikonica, tekst levo, širi prozor sa skrolom ako je tekst dug, žuto dugme za potvrdu;
  - novo `cancelLabel`;
  - `z-[60]`, da prozor uvek bude iznad prozora za unos.
- `src/components/ui/SaveProgress.jsx` (nov): prozor sa krugom i kvačicom.
- `src/components/SaveDailyReportStates.jsx`: upozorenja kroz `askConfirm` (Promise) i `SaveProgress` pri čuvanju.
- `src/utils/dayCheck.js`: tekst upozorenja „liči na popis“ pominje nova dugmad umesto OK/Otkaži.
- `src/index.css`: animacije `save-check` (iscrtavanje kvačice) i `save-pulse`.

## Urađeno
**Upozorenja** (provere i redosled su isti: 013/015 → 016 → 017)
- `askConfirm(opts)` otvara `ConfirmModal` i vraća Promise. `handleSave` i `handleUpdateSave` sada `await`-uju provere, a ostala logika je ista.
- **Brojač** (013, 015):
  - naslov „Proveri brojače“, ispod spisak piva i saveti, isti tekstovi kao pre;
  - dugmad „Vrati se“ / „Ipak sačuvaj“.
- **Dan bez potrošnje** (016): isti tekst (`NO_CHANGE_TEXT`), dugmad „Vrati se“ / „Da, sačuvaj“.
- **Liči na popis** (017):
  - naslov „Da li je danas rađen popis?“;
  - dugmad „Jeste, ne čuvaj“ / „Nije, sačuvaj“;
  - tekst sada upućuje na ta dugmad.
- Esc, klik pored prozora i „Vrati se“ znače „ne čuvaj“, isto kao Otkaži ranije.

**Krug pri upisu** (i za „Sačuvaj stanje“ i za „Sačuvaj izmene“)
- Kad prođu upozorenja i provera točilica, otvara se prozor sa zelenim krugom i tekstom „Upisujem stanje…“ (ili „Čuvam izmene…“) i procentom.
- Tempo je isti kao kružić u kalendaru (`ringProgress`):
  - dok se čeka server, krug ide ka 90%;
  - kad svi pozivi uspeju, dopuni se do 100%;
  - traje najmanje 0,7 s.
- Na 100% se iscrta kvačica, krug se oboji blago zeleno i jednom pulsira sa zelenim sjajem (vlasnik: samo jednom). Tekst postaje „Stanje upisano“ (ili „Izmene sačuvane“) i prozor posle ~1,2 s sam nestane.
- Ovo zamenjuje popup „Uspeh ✅“ sa dugmetom OK.
- Greška se prikazuje kao i pre:
  - novi unos: crvena poruka u formi;
  - izmena: popup „Greška“.
  Krug se tada odmah gasi.
- Ako je „prosuto (kanta)“ neispravno, krug se gasi i prikazuje se poruka, kao pre.
- Posle uspešnog upisa forma se zatvara i kod novog unosa, ne samo kod izmene (zahtev vlasnika). Uz to se osvežavaju uneta stanja (`refreshStates`), pa „Unesi dnevno stanje“ odmah postaje isključeno i nema duplog upisa. Ranije se lista nije osvežavala posle novog unosa.

**Tempo kruga** (zahtev vlasnika: da ne zakuca na 90%, nego da ide sporije i ravnomerno)
- Krug pri čuvanju ima svoj tempo, `saveRingProgress` u `ringProgress.js`. Kružić u kalendaru je ostao isti.
- Dok se čeka, raste linearno do 85% za 3 s (`SAVE_EXPECTED_MS`). Ako server kasni, nastavlja polako da raste ka 99% i nikad ne stane.
- Kad upis uspe, ravnomerno se dopuni do 100%:
  - za najmanje 0,5 s;
  - ceo krug traje najmanje 1,8 s, i kad je server brz.
- Ako se pokaže da je upis na produkciji obično brži ili sporiji, dovoljno je promeniti `SAVE_EXPECTED_MS`.

## Testovi
- `dayCheck.test.js` i dalje prolazi, jer proverava početak teksta i „dugme „Popis““.
- `ringProgress.test.js` ima 5 novih testova za `saveRingProgress`:
  - linearno dok traje, bez zakucavanja na 90;
  - puzi ali ne dođe do 100 ako server kasni;
  - brz odgovor i dalje traje bar 1,8 s;
  - spor odgovor se dopuni za 0,5 s;
  - nikad ne ide unazad.
- Frontend je 44/44.
- Prozori i animacija su čist UI, bez infrastrukture za testove komponenti (backlog: Vitest + Testing Library).
- `npm run build` prolazi.
- Lint:
  - `ConfirmModal.jsx`, `SaveProgress.jsx` i `dayCheck.js` su čisti;
  - `SaveDailyReportStates.jsx` ima istih 9 starih grešaka.

## Otvoreno
- [x] Vlasnik: pregledano, odobreno za dev (2026-12-11).
- [ ] Merge na main i provera na Vercel-u.
