# 038 — Dnevni unos: „Unos dnevnog stanja (skener)“
Tip: feature | Status: in-progress | Okruženje: DEV

## Cilj (vlasnik, 2026-12-25)
Na stranici dnevnih izveštaja, pored unosa dnevnog stanja, dugme koje otvara modal iste veličine kao ručni unos. U njemu je za taj dan (nalog) sve što su konobari skenirali: vrednosti i slike.
- Postojeće dugme se sada zove „Unesi dnevno stanje (ručno)“, a novo „Unos dnevnog stanja (skener)“.
- **Za sada samo prikaz.** Kasnije: upis stanja za taj dan iz skeniranih vrednosti (uz mogućnost izmene vrednosti koje su konobari slikali), pored ručnog upisa. Vezano za AUTO/MANUAL iz [037](037-ocitavanja-konobara.md).

## Urađeno (2026-12-25, DEV)
- `SaveDailyReportStates.jsx`: prvi red dugmadi je „Unesi dnevno stanje (ručno)“ i „Unos dnevnog stanja (skener)“, a drugi „Izmeni stanje“ i „Obriši nalog“. Skener dugme je aktivno čim nalog postoji (nezavisno od toga da li je stanje već uneto, jer je samo prikaz).
- `components/ScanDailyStateModal.jsx`: isti okvir kao modal ručnog unosa (`max-w-5xl`, `max-h-[85vh]`), naslov i dan. Zatvara se na X, ESC ili klik pored.
- `components/ReadingsDayList.jsx`: lista iz stranice „Očitavanja“ izdvojena u zajedničku komponentu. Ovde je bez ispravke i sa malom slikom u svakom redu (klik otvara veliku). Stranica `/ocitavanja` je ostala ista (sa ispravkom).
- `ReadingImageModal`: ESC zatvara samo sliku (capture + `preventDefault`), modal skenera ispod ostaje otvoren.
- Lint: novi fajlovi su čisti. U `SaveDailyReportStates.jsx` ostaje 12 starih problema (isti broj kao pre izmene). Frontend testovi 201 prolazi (lista piva/očitavanja je pokrivena u `readingsOverview.test.js`), build OK.

## Učitavanje, modernije i fluidnije (2026-12-25)
Vlasnik: umesto teksta „Učitavam…“ (lista skače kad podaci stignu).
1. **Skeleton**: sivi pulsirajući redovi istog oblika i visine kao pravi (mala slika, naziv, oznaka, vrednost). Broj redova = broj piva ako je lista piva već tu, inače 8.
2. **Promena dana**: stara lista ostaje i izbledi (`opacity-40`, bez klikova), uz kružić pored „Poslato“. Nova se pojavi blago (`.list-fade-in` u `index.css`, 180 ms; isključeno uz `prefers-reduced-motion`).
3. **Memorija** (`api/readingsCache.js`, dok je aplikacija otvorena): lista piva se preuzima jednom. Očitavanja dana se pamte i prikažu odmah, a u pozadini se uvek osveže (konobari šalju i dalje). Slike se preuzimaju samo jednom.
4. **Slike**: mala slika ima pulsirajući kvadrat pa se blago pojavi. Velika slika se otvara odmah ako je mala već stigla (ista slika). Inače pulsirajuća površina pa fade-in. Na stranici „Očitavanja“ slika počinje da se preuzima čim se mišem pređe preko dugmeta.
5. **Traka „Poslato“** kreće od 0 i glatko se popuni (700 ms), i kad su podaci već u memoriji.

## Izmena vrednosti u modalu (2026-12-25)
Vlasnik: pored svake vrednosti dugme „Izmeni“, da admin ispravi vrednost ako nije siguran.
- Modal skenera koristi istu ispravku kao stranica „Očitavanja“ (`PUT /api/readings/{id}`; vrednost konobara ostaje zapisana, ispravka je žuta sa „ispravio Admin (konobar: …)“).
- Dugme sa natpisom „Izmeni“ / „Otkaži“ (i na stranici „Očitavanja“). Enter čuva, ↺ vraća vrednost konobara, ESC u polju otkazuje samo izmenu (modal ostaje otvoren).
- Ispravka menja samo očitavanje, ne dnevno stanje (upis stanja dolazi kasnije).

## Kasnije
- Upis stanja iz skeniranih vrednosti: popuni formu ručnog unosa vrednostima konobara (admin ih menja pre čuvanja) ili direktan upis; odlučiti uz AUTO/MANUAL.
- Jučerašnja vrednost i potrošnja uz svaki red.
