# 037 — Očitavanja konobara: izmena vrednosti, slanje sa slikom, pregled za admina
Tip: feature | Status: in-progress | Okruženje: DEV

## Cilj (vlasnik, 2026-12-24)
1. Posle skeniranja (vaga ili brojač) konobar vidi prepoznatu vrednost i **može da je izmeni** pre slanja. Primer: Tuborg L3 se ne vidi ni golim okom.
2. Pri slanju u bazu ide i **slika**, da admin može da je pogleda i kasnije ispravi nejasnu vrednost.
3. Admin za sada **prati proces**: lista očitavanja (pivo, prepoznato, poslato, slika) i ispravka vrednosti.
4. **Kasnije (poseban task):** automatika. Očitavanje se samo upisuje u dnevno stanje, a admin bira **AUTO** ili **MANUAL**.

## Odluke
- Slike su u bazi (Postgres), smanjene: JPEG ~1000 px po dužoj strani, ~100 KB. Bez novih servisa i ključeva.
- Slike se čuvaju **14 dana**, a vrednosti ostaju. Brisanje radi sam backend (slika se postavi na NULL), bez posebnog posla na serveru.
- Tabela se pravi SQL skriptom, **samo na DEV-u** (projekat nema EF migracije). PROD tek uz deploy i odobrenje vlasnika.

## Plan
1. Frontend: polje za izmenu vrednosti u rezultatu skenera (vaga: jedan broj; brojač: po točilici) i dugme „Pošalji“.
2. Backend:
   - tabela `konobar_readings`: ko, kada, vrsta (vaga/brojač), pivo, točilica, linija, uređaj, prepoznato, poslato, sigurnost, admin ispravka, slika;
   - `POST /api/konobar/readings` (USER, ADMIN);
   - `GET /api/readings?date=` (ADMIN, bez slike), `GET /api/readings/{id}/image` (ADMIN), `PUT /api/readings/{id}` (ADMIN, ispravka).
   - Brisanje slika starijih od 14 dana.
3. Frontend admin: stranica „Očitavanja“ (izbor dana, lista, slika na klik, ispravka).
4. Kasnije: AUTO/MANUAL (novi task).

## Testovi
- Backend: slanje (validacija, veličina slike), lista po danu, slika samo za ADMIN, ispravka, brisanje starih slika, USER ne vidi admin listu.
- Frontend: smanjivanje slike / pretvaranje vrednosti (zarez → tačka) kao čiste funkcije.

## Urađeno (2026-12-24, DEV)
**Backend**
- Entitet `KonobarReading`, tabela `konobar_readings` (SQL: `backend/OLDBRICK-STANJE-ARTIKALA-APP/sql/037_konobar_readings.sql`). Pokrenuto **samo na DEV-u** (provera hosta `octnzauqwk…`).
- `KonobarReadingService`:
  - provera vrste (`vaga`/`brojac`), vrednosti (0–1.000.000), točilice (1–8) i aktivnog piva;
  - slika samo JPEG, do 600 KB, base64 ili data URL;
  - lista po **beogradskom** danu, sa nazivom piva i bez slike;
  - ispravka admina (null = vrati na vrednost konobara); vrednost konobara ostaje zapisana;
  - brisanje slika starijih od 14 dana pri svakom novom slanju.
- `POST /api/konobar/readings` (USER, ADMIN; `RequestSizeLimit` 1 MB). `ReadingsController` (samo ADMIN): `GET /api/readings?date=`, `GET /api/readings/{id}/image`, `PUT /api/readings/{id}`.
- Testovi: `KonobarReadingTests` (7) + `RoleAccessTests` (Readings 401/403, slanje bez tokena 401; refleksija proverava da je `ReadingsController` samo za ADMIN). Backend: 149/149.
- Ručna provera na DEV-u: POST → GET (Haineken, `imaSliku`) → slika (image/jpeg) → PUT ispravka. Probni red je obrisan.

**Frontend**
- Skener: posle čitanja vage ili brojača prikazuje se odeljak **„Za slanje“** sa poljem za svaku vrednost (vaga; brojač po točilici, npr. Tuborg L1 i L3).
  - Vrednost je unapred popunjena prepoznatom, konobar je menja; zarez ili tačka (`utils/readingValue.js`).
  - Uz izmenu piše „izmenjeno (prepoznato: …)“.
  - „Pošalji“ šalje pivo, točilicu, liniju, uređaj, prepoznato, poslato, sigurnost i sliku smanjenu na 1000 px (JPEG 0.72). Traži izabrano pivo i ispravnu vrednost.
- Admin: stranica **„Očitavanja“** (`/ocitavanja`, u gornjem i donjem meniju):
  - izbor dana; za svako očitavanje vreme, konobar, pivo, linija/točilica/uređaj;
  - prepoznato / konobar poslao (žuto ako je izmenio) / admin;
  - slika na klik, ispravka i „Vrati“.
- Testovi: `readingValue.test.js` (4). Frontend: 197 testova, 194 prolazi, 3 su `todo`.

## Dan (nalog) za koji se šalje (2026-12-24)
Vlasnik: vreme slanja nije isto što i dan za koji se stanje upisuje, pa konobar bira dan.
- Kolona `datum` (`sql/037b_konobar_readings_datum.sql`, pokrenuto na DEV-u; postojeća očitavanja su dobila dan slanja po beogradskom vremenu).
- Backend: `Datum` je obavezan, ne sme biti u budućnosti ni stariji od 14 dana (beogradsko „danas“). Lista ide po `Datum` (ne po vremenu slanja) i vraća `IdNaloga` ako za taj dan već postoji nalog.
- Skener: polje „Za dan (nalog)“ sa nazivom dana. Podrazumevano je danas, a **pre 6:00 jučerašnji dan** (smena se završava posle ponoći; `NEW_DAY_HOUR`). Opseg je 14 dana unazad do danas. Posle slanja piše „Poslato za sreda, 24.12.2026.“
- Admin: lista po izabranom danu; uz svako očitavanje „poslato 24.12. 11:07“; iznad liste „nalog za ovaj dan postoji / još nije napravljen“.
- Testovi: backend 152/152 (dan obavezan, budućnost/14 dana, posle ponoći, lista po danu, nalog). Frontend 200: 197 prolazi, 3 su `todo` (`readingValue`: podrazumevani dan, opseg, prelaz meseca).
- Ručna provera na DEV-u: bez datuma 400, budućnost 400, za juče 200 i pojavljuje se pod 23.12. Probni red je obrisan.

## Pregled po nalogu i jedno slanje po pivu (2026-12-24)
Vlasnik: admin bira dan i vidi listu piva kao u dnevnom unosu (šta je poslato i šta fali), slika u modalu. Za isto pivo se ne šalje više puta; bez piva se ne šalje.
- Backend: `IdPiva` je obavezno („Izaberite pivo.“). Drugo slanje za isti dan, pivo i točilicu (bez točilice = točilica 1) vraća **409** sa porukom „Tuborg (točilica 2) je već poslato za 24.12. Ako vrednost nije dobra, javite adminu.“ Ispravku radi admin.
- `sql/037c_konobar_readings_jedno_po_pivu.sql`: `id_piva NOT NULL` + jedinstveni indeks `(datum, id_piva, COALESCE(tocilica, 1))` (štiti i od dva istovremena slanja; kontroler tada takođe vraća 409). Pokrenuto na DEV-u (pre toga provereno: nema duplikata ni redova bez piva).
- Skener: brojač sa dve točilice šalje svaku posebno; ako je jedna već poslata, druga ipak ide, a konobar vidi poruku.
- Admin stranica `/ocitavanja`: izbor dana, „nalog postoji / još nije napravljen“ (iz `getAllReportDates`, radi i bez očitavanja), „Poslato 3 / 10“ sa trakom. Lista: aktivna piva redom kao u dnevnom unosu (`utils/articleOrder.js`), kesa sa više točilica = red po točilici (T1, T2), oznaka VAGA/BROJAČ. Poslato: vrednost, vreme, konobar, „skener: 77“ ako je konobar menjao, „ispravio Admin (konobar: …)“. Nije poslato: prigušen red. ✏️ otvara ispravku u redu (Enter čuva, ↺ vraća na vrednost konobara).
- Slika: modal (`components/ReadingImageModal.jsx`), zatvara se na X, ESC ili klik pored slike.
- Očitavanje za pivo koje više nije aktivno ide na kraj liste („nije u listi“), ne računa se u „poslato“.
- Testovi: backend 154/154 (pivo obavezno; duplikat isti dan/pivo/točilica, drugi dan i druga točilica mogu). Frontend `readingsOverview.test.js` (redosled, točilice, uparivanje, neaktivno pivo): 201 prolazi, 3 todo.
- Ručna provera na DEV-u: duplikat 409, bez piva 400.
- Kasnije: jučerašnja vrednost i potrošnja uz svaki red (vlasnik: „to ćemo kasnije“).

## Za PROD (kasnije, uz odobrenje)
- Pokrenuti `sql/037_konobar_readings.sql`, pa `037b_konobar_readings_datum.sql`, pa `037c_konobar_readings_jedno_po_pivu.sql`, pa `040_konobar_readings_prosuto.sql` (task 040) na PROD bazi pre deploy-a backenda.
- Proveriti veličinu zahteva na runasp.net (slika ~130 KB kao base64).

## Beleške / odluke
