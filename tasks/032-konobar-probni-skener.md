# 032 — Konobar: probni skener (čitanje teksta sa slike)
Tip: feature | Status: in-progress | Okruženje: DEV

## Cilj
Zahtev vlasnika (2026-12-16): pre vage napraviti probnu verziju u kojoj konobar slika tekst koji vlasnik napiše na papiru, a aplikacija ga pročita. Odluka iz 031: čitanje „kroz kod“ (OCR), bez LLM-a.

## Pristup
- OCR je `tesseract.js` (v6) i radi u browseru. Za probu nema izmena na backendu i slika ne ide na server.
- Jezici: `srp_latn` + `eng`. Podaci se preuzimaju sa CDN-a pri prvom čitanju, posle toga su u kešu browsera.
- Pre čitanja slika se smanjuje na 1600 px po dužoj strani. Opciono se prebacuje u sivo i dobija rastegnut kontrast (2–98%).
- Opcija „Samo brojevi“ (`tessedit_char_whitelist` = `0123456789.,-`) služi kao priprema za displej vage.

## Zahvaćeno (fajlovi)
- `package.json`: `tesseract.js`. Biblioteka se učitava tek na stranici skenera (`import()`).
- `src/pages/konobar/KonobarScan.jsx` (novo), ruta `/konobar/skener` (USER i ADMIN):
  - dugmad „Uslikaj“ (kamera na telefonu) i „Iz galerije“;
  - prikaz slike, traka napretka, pročitani tekst;
  - sigurnost (%), vreme i nađeni brojevi, dugme „Kopiraj“.
- `src/pages/konobar/KonobarHome.jsx`: kartica vodi na skener („Probaj skener“), oznaka „Proba“.
- `src/App.jsx`: ruta.
- `src/utils/ocrText.js` (`cleanOcrText`, `extractNumbers`), `src/utils/imagePrep.js` (`fitSize`, `grayscaleStretch`) + `ocrText.test.js`.

## Testovi
- Frontend: 64/64 (`npm test`), 5 novih.
- Lint za izmenjene fajlove je čist, `npm run build` prolazi.
- U Node-u provereno da se `srp_latn` + `eng` učitavaju.

## Problem: stranica se resetuje posle slikanja (2026-12-16)
- Simptom: na telefonu, posle „Uslikaj“, stranica se ponovo učita i slika se izgubi.
- Uzrok: Vite dev server. Dok je kamera otvorena, browser je u pozadini i HMR websocket pukne. Kad se vrati, Vite klijent radi `location.reload()`. U logu se vidi ponovno učitavanje stranice bez izmene fajlova.
- Na Vercel-u (build) ovoga nema.
- Za probu na telefonu se koristi `npm run build` + `npm run preview` (port 4174, isti `/api` proxy, dodat `preview` u `vite.config.js`). Build ne sadrži PROD adresu, jer `.env.local` gasi `VITE_API_BASE_URL`.
- Ako se i na preview-u resetuje, onda telefon gasi tab zbog memorije dok je kamera otvorena. Rešenje je kamera unutar stranice (`getUserMedia`), koja traži HTTPS (Vercel ili lokalni sertifikat).

- Na preview-u (http) galerija radi, ali „Uslikaj“ i dalje ne radi. Telefon gubi stranicu dok je otvorena aplikacija kamere.
- Rešenje: kamera u stranici.
  - `src/pages/konobar/CameraCapture.jsx`: `getUserMedia`, zadnja kamera, okvir za nišanjenje, okruglo dugme za slikanje.
  - `src/utils/camera.js`: `canUseLiveCamera()`. Bez HTTPS-a se i dalje koristi `<input capture>`.
- `npm run preview` radi preko HTTPS-a (`@vitejs/plugin-basic-ssl`, samo kad je `isPreview`). Telefon jednom prikaže upozorenje za samopotpisan sertifikat. Dev server i build za Vercel se ne menjaju.

- Sa kamerom u stranici: slika se pojavi, pa odmah nestane i stranica se ponovo učita.
  - U kodu ništa ne radi reload: nema `location.reload`, a skener ne zove API.
  - Sumnja: browser na telefonu ponovo učitava tab (memorija).
- Urađeno:
  - **PRIVREMENA dijagnostika** (`src/utils/scanDiag.js`, `installScanDiag()` u `main.jsx`, plugin `previewDiagLog` u `vite.config.js`).
    - Šalje samo na portu 4174, u log preview servera.
    - Beleži: tip učitavanja (`navigation.type`), `document.wasDiscarded`, greške, skrivanje taba, korake kamere i OCR-a.
    - **Ukloniti posle probe.**
  - Kamera traži 1280×960 umesto 1920×1080 i gasi se odmah posle slikanja. Slika je najviše 1600 px.
  - Poslednja slika se čuva u `sessionStorage` (`src/utils/lastScanImage.js`) i vraća se posle ponovnog učitavanja. Test za `dataUrlToFile`.

- Prva proba sa dijagnostikom:
  - Telefon je bio na staroj adresi (dev server `:5174`, http), pa je dev server ugašen.
  - Zatim je prijava vraćala 500, jer lokalni backend nije radio (`ECONNREFUSED` u preview proxy-ju).
  - Backend se gasio bez greške više puta. Tada je druga Claude sesija na istom računaru (projekat ELBRACO, `dotnet run`) restartovala svoj backend. Verovatno gasi sve `dotnet` procese.
  - Lokalno se backend sada pokreće direktno iz `bin\Debug\net8.0\OLDBRICK-STANJE-ARTIKALA-APP.exe` (`ASPNETCORE_ENVIRONMENT=Development`, `ASPNETCORE_URLS=https://localhost:7073;http://localhost:5113`).
- Telefon: Android 10, Chrome 158, 8 GB RAM.
- Druga proba: kamera radi, slika ostaje, nema ponovnog učitavanja.
  - Rukom napisano „558“ (samo brojevi, bez kontrasta) pročitano je kao `9209090902 000. 3 43…`, sigurnost 15%.
  - Uzrok: čitala se cela slika (ivice papira, senke) kao stranica teksta.
- Ispravka:
  - Slika se seče na žuti okvir (`guideToVideoRect`, 2 testa) i dobija beli rub. Okvir je niži (`h-28`).
  - Za „Samo brojevi“ važi `tessedit_pageseg_mode = 7` (jedan red).
  - „Samo brojevi“ i „Kontrast“ su podrazumevano uključeni. Pročitani tekst ide u dijagnostiku.

- Treća proba: prazan rezultat u svim režimima. Dijagnostika sada šalje i slike (`diagImage`, POST `/__diag-img`, čuvaju se u `%TEMP%\oldbrick-scan-diag`).
  - Isečak je oštar: „558“ plavom hemijskom na papiru sa linijama.
  - Tesseract je smetala linija sveske preko isečka i ivica papira/belog ruba.
- Laboratorija (Node, ista `imagePrep.js` + tesseract.js) na toj slici:
  - Nova obrada `extractDigits`:
    1. adaptivni prag (Bradley);
    2. brisanje uspravnih, pa vodoravnih dugih linija (nagib do ~7°, a gde potez cifre prelazi liniju, taj deo ostaje);
    3. brisanje mrlja i onoga što dodiruje ivicu;
    4. isečak oko tinte, cifre 56 px.
  - Rezultat obrade je čista slika samo sa „558“.
  - PSM 8 je bolji od 7, jer 7 gubi poslednju cifru.
  - **Granica Tesseract-a za rukopis:** ista čista slika u 17 veličina daje otprilike pola „558“, a pola „559“. Za „559“ je sigurniji (do 89%), pa ni glasanje to ne rešava.
- U aplikaciji:
  - „Samo brojevi“ koristi `extractDigits` + PSM 8.
  - Kamera više ne dodaje beli rub.
  - Kad u okviru nema tinte, prikazuje se poruka.
  - 10 testova u `imagePrep.test.js`; ukupno 77/77.

- Četvrta proba: „234“ rukom. Obrađena slika je savršeno čista, ali rezultat je bio prazan.
  - **Greška:** sa `srp_latn` + spiskom cifara Tesseract uvek vraća prazno. Za „Samo brojevi“ worker je sada samo `eng`.
  - **Zaključak:** ni sa `eng` Tesseract ne čita rukom pisano „234“. Probane su sve kombinacije (OEM 0 i 1; PSM 6, 7, 8, 10, 13; sa i bez spiska cifara), a najbolje je bilo „7 She“, „15W“, „7“.
  - **Tesseract nije za rukopis.** Dalje doterivanje za papir nema smisla. Sledeće je proba na displeju vage.

## Sopstveni čitač cifara, bez Tesseract-a i bez AI servisa (2026-12-16)
Vlasnik želi rešenje u kodu, bez LLM-a. Rukom pisane cifre sada čita naš čitač, `src/utils/digitReader.js`. Sve radi u browseru i slika ne ide na server.
1. `extractDigits` (kao i do sada) daje očišćenu masku.
2. `splitDigits` je podeli na cifre u dva prolaza:
   - prvi, grubo: nađe cifre i izbaci trag van reda (ivica prsta), tačkice i mrlje;
   - drugi: iseče samo cifre na istu visinu (56 px), podeblja ih za 2 px, jer bleda hemijska posle praga ostaje isprekidana, i ponovo ih podeli.
   - Delovi iste cifre (crta kod 5, potezi kod 4) se spajaju. Uslov je da se po širini preklapaju i da su po visini blizu. Cifre koje se dodiruju dele se na najtanjem mestu.
3. `toMnist`: svaka cifra ide u 28×28 kao u MNIST-u. Duža strana je 20 px, a težišna tačka je u centru. Tanak potez se podeblja.
4. Mala CNN (`digitModel.json`, ~110 KB, ~20 hiljada težina), trenirana na MNIST-u (60.000 rukom pisanih cifara) u čistom JS-u: `scripts/train-digit-model.mjs`.
   - Trening koristi rotacije, smicanje, skaliranje, pomeraje i deblji/tanji potez.
   - MNIST test: 99,36%.
5. `classifyDigitViews` čita istu cifru iz 45 malo drugačijih pogleda (nagib, veličina, pomeraj) i uzima prosek. Bez toga je „3“ sa ravnim vrhom u 2345 čitana kao 5.

Rezultati na slikama sa telefona:
- Tesseract: 558→559, 234 i 2345 nepoznati.
- Novi čitač: **558 (3 slike), 234 (2 slike) i 2345, sve tačno**, za oko 0,1 s po broju.
- Kod 2345 je sigurnost za „3“ samo 56%.

U aplikaciji:
- „Samo brojevi“ koristi novi čitač. Model se učitava tek pri prvom čitanju (poseban chunk).
- Rezultat prikazuje svaku cifru sa sigurnošću. Nesigurne (<80%) su žute, uz „možda X“ (drugi izbor).
- Tesseract ostaje samo za tekst.

Testovi (`src/utils/digitReader.test.js`, 13):
- segmentacija: spajanje delova, izbacivanje traga i tačke, deljenje spojenih cifara;
- `toMnist`, `classifyDigit`, `warpDigit`;
- 6 maski sa pravih slika (`src/utils/__fixtures__/handwritten-digits.json`; samo crno-bele maske, ne fotografije) moraju da daju tačan broj.

Ukupno 90/90 testova.

Proba vlasnika na telefonu sa novim čitačem: „dosta bolje“. Iz loga:
- Tačno: 36581, 2345 (3 sa 99%), 58 i 44 posle ispravke.
- Zahtev vlasnika: decimalni zarez treba da se čita („361,33“ je dalo „36133“).
  - Dodato: mali deo na dnu reda ili malo ispod, između dve cifre, je decimalni znak (`findSeparators`). U tekstu je „,“ i ne ulazi u sigurnost.
  - Tačka u gornjem delu reda ili posle poslednje cifre ne računa se.
- „44“ je čitano kao „4“: prečka spaja dve četvorke u jedan deo, a model taj deo vidi kao 4 sa 100%.
  - Dodato: širok deo se probno deli na dve polovine. Podela se prihvata ako su obe polovine sigurnije od celine, ili ako je deo širok bar 0,9 visine, a obe polovine su ≥95%.
  - Prag 95% postoji zato što se široka 5 raspadala na „55“ sa polovinama od 85%.
- Mutna slika flomasterom (58) daje „20“ sa sigurnošću 31–53%. U aplikaciji je to žuto upozorenje. Kad je slikana oštro, pročitana je tačno.
- Ne pokriva se: svetle cifre na tamnoj podlozi (štampano „G15“, tastatura) i obična slova.
- Odbačen veći model (16/32 filtera, elastična izobličenja). Na MNIST-u ima 99,3%, ali slike sa telefona čita pogrešno (558→777).
- Fixture ima 13 slika. Ukupno 98/98 testova.

Treća proba vlasnika (2026-12-17): zarez veći od uobičajenog čitan je kao „1“. Primer: „5281,45“ je dalo „5281145“, a jednom „528145“, kad se zarez spojio sa 1. Ispravke:
- Zarez se prepoznaje po položaju, ne samo po veličini. Cifra počinje pri vrhu reda, a zarez tek u donjoj polovini (`isCommaShape`).
  - Takav deo se ne klasifikuje kao cifra, čak i kad je visok skoro kao cifra.
- Zarez odmah desno od cifre, koji počinje u njenoj donjoj polovini i spušta se ispod nje, ne spaja se sa njom (`looksLikeCommaAfter`).
- Deo više od 1,6× visine cifara nije cifra. Primer je spirala sveske, koja je ispadala kao „1“ i usput kvarila deljenje 5 i 8 koje se dodiruju.
- Evropski rukopis: MNIST je američki (1 je prosta crta, 7 bez crtice), pa je jedinica sa kapicom čitana kao 4.
  - Trening sada polovini jedinica docrtava kapicu, a 40% sedmica dobija crticu.
  - Na MNIST testu daje 98,99% (ranije 99,36%; MNIST nema evropske 1 i 7).
  - Na slikama vlasnika daje 20/21 (ranije 19/21).
- Probna podela širokog dela na dve cifre prihvata se samo ako kolona reza preseca najviše jedan potez (`strokesAtColumn`). Kod 44 to je prečka, a široka 5 se više ne deli na „55“.
- Fixture ima 21 sliku: „5281,45“ ×3, „361,33“ ×3, „4012345,3“, 36581 sa spiralom. Tačno je 20/21, a mutna slika je označena kao nesigurna.
- Ukupno 108/108 testova.

Četvrta proba (2026-12-17), na novom modelu:
- Rukopis na papiru: 9 novih slika, 6 tačnih. Tačni su 234, 44, 36581 i dva puta 5281,45.
- Tri greške:
  - „5281,45“ → „5281,46“ (5 kao 6, 86%);
  - dva puta „4012345,3“ → „4012245,3“. Vlasnikova „3“ sa ravnim vrhom čitana je kao 2, sa 49–64%, žuto u aplikaciji.
  - Sve tri su u fixture-u kao `todo`.
- Novčanica „50“: tačno.
- Svetle cifre na tamnom (ekran „5558“, tastatura, štampano „G15“, natpis na podlozi): pogrešno.
  - Dodato `isDarkBackground` (medijana osvetljenosti < 110). Tada `extractDigits(…, invert = true)` obrće boje, pa je maska čista (npr. „+ 5558“).
  - Papir je imao medijanu 149–182, tamne slike 38–97.
  - Biranje „sigurnijeg“ od dva čitanja je odbačeno: lažna „1“ sa 97% je pobedila tačno „5281,45“.
  - **I dalje ne čita štampani font**: model je učen na rukopisu, pa je čista maska „5558“ pročitana kao „46880“.
  - Za displej vage (7-segmentne ili štampane cifre) treba dotrenirati model na takvim ciframa. To ima smisla tek uz sliku prave vage.
- Fixture ima 30 slika. Ukupno 119 testova: 116 prolazi, 3 su `todo`.

## Naziv piva sa papirića (2026-12-17)
Cilj vlasnika: na istoj slici su vaga i papirić sa nazivom piva, zavezan za bure. Odluka vlasnika: pročitano se poredi sa nazivima aktivnih piva. Ako sistem nije siguran, konobar bira jedno od najsličnijih.

- **Backend:** `GET /api/konobar/beers` (USER i ADMIN) vraća aktivna piva, `[{ id, nazivPiva }]`, sortirano po nazivu. Samo čita podatke.
  - DTO: `KonobarBeerDto`.
  - Testovi: vraća samo aktivna piva; bez tokena vraća 401.
- **Čitanje:** Tesseract na celoj slici (siva) čita rukopis vrlo loše, a na 4 od 6 papirića nije vratio ništa.
  - Sada slika ide kroz isto čišćenje kao brojevi (`extractDigits`: prag, bez linija sveske, isečak), PSM 6.
  - Čitaju se dve varijante, obična i podebljana (`thicken` 1).
  - Primeri: „Pavlaner P&emice“, „KozeL tauno“, „Poulaver Suetli“, „Stara Cigla Sav“.
- **Poređenje (`src/utils/beerMatch.js`):**
  - Tekst se normalizuje: mala slova, bez kvačica, samo slova i cifre.
  - Svaka reč naziva traži najsličniju reč u tekstu (Levenshtein), uključujući spoj dve susedne reči. Duže reči nose više.
  - Skor: 0,7 × poređenje po rečima + 0,3 × poređenje celog teksta. Za svako pivo važi bolja od dve varijante.
  - Pivo se bira samo ako mu je skor ≥ 0,55 i ako je ≥ 0,12 ispred drugog. Inače konobar bira između 3 najbliža ili sa celog spiska.
- **Na 6 papirića vlasnika:** 4 puta sam izabrao tačno, 2 puta ponudio izbor sa tačnim pivom na prvom mestu. Nijednom nije sam izabrao pogrešno.
- **UI skenera:** izbor „Šta je na slici?“: Broj / Naziv piva / Tekst. Rezultat je `BeerChoice.jsx`:
  - zeleno: izabrano pivo i „Promeni“;
  - žuto: „Nisam siguran“, najbliža piva sa % i padajući spisak svih aktivnih piva.
- **Testovi:** `beerMatch.test.js` (normalizacija, Levenshtein, skor, odluka, 6 stvarnih čitanja sa telefona). Ukupno 131 test: 128 prolazi, 3 su `todo`. Backend: 131/131.
- **Proba vlasnika u aplikaciji (9 slika):**
  - Sam je tačno izabrao 6 puta: Paulaner psenica ×2, Paulaner svetli, Stara cigla svetla, Kozel tamno, Paulaner psenica.
  - 3 puta je ponudio izbor, za Stara cigla IPA, i tačno pivo je svaki put bilo prvo.
  - Nijednom nije sam izabrao pogrešno.
  - „IPA“ rukom (velika slova) se čita kao „has)“, „179“, „1%“, „{00“. Kratka reč daje malu razliku prema „svetla“, pa sistem pita. To je namerno, nema doterivanja da se izbegne preterano prilagođavanje ovim slikama.
  - Čitanja su dodata u `beerMatch.test.js` (20 testova).
- **Sledeće:** vaga i papirić na jednoj slici, sa dva okvira ili dva isečka. Zatim čuvanje (pivo + broj + slika) i predlog adminu.
- **Za deploy:** novi backend endpoint mora na produkciju pre frontenda.

## Vaga i papirić na jednoj slici, dva okvira (2026-12-17)
Odluka vlasnika: dva okvira u kameri.

- `CameraCapture` prima `guides`, listu okvira u procentima prikazane slike, i za svaki okvir vraća poseban isečak: `onCapture({ [id]: File })`.
  - Okviri stoje na slici kamere, ne preko crnih traka (`containRect`, objekat i testovi u `imagePrep`).
- `utils/camera.js`: `SINGLE_GUIDE` i `BEER_AND_SCALE_GUIDES`.
  - Gore je plavi okvir „Naziv piva (papirić)“, jer je papirić vezan za bure.
  - Dole je žuti okvir „Broj sa vage“.
  - Ako je u praksi obrnuto, menjaju se samo `top` vrednosti.
- Skener ima novi podrazumevani režim „Vaga + pivo“. Naziv ide kroz Tesseract i `matchBeer`, broj kroz čitač cifara, a prikazuju se oba rezultata.
  - Galerija je u ovom režimu isključena, jer nema dva okvira. Za probe sa jednim okvirom ostaju režimi Broj, Naziv piva i Tekst.
- Dijagnostika šalje `isecak-name.jpg`, `isecak-number.jpg`, `ocr-ulaz-naziv.png` i `ocr-ulaz-broj.png`.
- Testovi: 137 prolazi, 3 su `todo`. Lint je čist za fajlove skenera (u starim komponentama postoje ranije greške).

## Bez okvira: broj i naziv se sami nalaze na slici (2026-12-17)
Vlasnik ne želi okvire („nebitno je da li je broj gore ili dole“). Dva okvira su uklonjena (`BEER_AND_SCALE_GUIDES`). U režimu „Vaga + pivo“ kamera slika ceo kadar, a radi i „Iz galerije“.

Novi modul `src/utils/sceneText.js`:
1. `cleanSceneMask`: tinta na celoj slici.
   - Brišu se uspravne i vodoravne linije duže od 150 px (linije na malom papiriću su kratke), mrlje ispod 25 px i sve što dodiruje ivicu kadra.
2. `findTextBlocks`: delovi u istom redu spajaju se u natpise.
   - Prvo slova u reč (razmak ≤ visina slova), zatim reči u red (razmak ≤ 2,5 visine slova, slična veličina slova).
   - Bez drugog koraka „Paulaner“ i „Pšenica“ su ispadali kao dva bloka.
   - Zarez koji visi ispod reda ostaje uz broj.
3. `sceneCandidates`: blokovi sa obe polarnosti.
   - Tamno na svetlom važi samo za blokove na svetloj podlozi, a obrnute boje samo na tamnoj (LED displej), inače „tinta“ postaje oreol oko slova.
   - Svaki blok se seče na visinu 56 kao `extractDigits`.
4. `analyzeScene`: svaki blok dobija bodove za broj (prosečna sigurnost cifara, jedna cifra vredi pola) i za naziv (Tesseract + `matchBeer`, samo za 3 najveća bloka na svetloj podlozi).
   - Bira se **par različitih blokova** sa najvećim zbirom, pa natpis slučajno pročitan kao cifre ne „pojede“ broj.
   - Ako nema broja ili naziva, prikazuje se ono što postoji. Bez naziva konobar bira pivo sa spiska.

Laboratorija (probne scene 960×1280 od isečaka vlasnika: naziv gore/broj dole, obrnuto, jedno pored drugog u pola veličine):
- **14/15 tačno**, i broj i pivo (pivo ili samo izabrano, ili prvo u ponudi).
- Jedina greška je poznata „3“ sa ravnim vrhom u pola veličine.
- Trajanje 1–3 s (Node).

UI:
- Ispod slike se prikazuje „Pronađen naziv“ / „Pronađen broj“ (isečci), da se vidi šta je aplikacija našla.
- Dijagnostika: `scene-blocks`, `scene-done`.
- Testovi `sceneText.test.js` (6). Ukupno 146: 143 prolazi, 3 su `todo`.

## Displej prave vage (2026-12-24)
Vlasnik je poslao 3 slike prave vage DY-F1 (bure ispod): tri zelena displeja (WEIGHT, UNIT PRICE, TOTAL PRICE), tamne 7-segmentne cifre. Dosadašnje čitanje (tinta na papiru) daje „111“, „00“, „11101“.

Novi modul `src/utils/scaleDisplay.js` (bez modela, ~8 KB, poseban chunk):
1. `findDisplays`: zeleno pozadinsko svetlo po boji (G > R+40, G > B+25). Na sve 3 slike nađena su tačno 3 displeja; težina je gornji (`pickWeightDisplay`).
2. `displayRatios` / `displayMask`: meri se R+B, ne zelena (zeleni kanal je zasićen: podloga 225, cifra 190; u R+B je cifra ~0.6 podloge). Podloga je medijana po koloni (odsjaj). Prag je Otsu, ograničen na 0.7–0.9.
3. `estimateShear` / `unshear`: nagib LCD cifara (najoštriji profil kolona).
4. Mreža ćelija (`digitPitch`, `digitGrid`): cifre i „1“ su poravnate udesno sa stalnim razmakom. Razmak se bira glasanjem po parovima desnih ivica, pa preciziranjem kroz najmanje kvadrate. Računa se iz gornjih 80% reda, jer se tačka inače spoji sa cifrom.
5. `readSegments` + `sharesToDigit`: tamnoća 7 zona se poredi sa svakim šablonom cifre (slaganje po segmentu). Sigurnost je razlika prema drugoj cifri.
6. Decimalna tačka je tamna mrlja pri dnu, između dve ćelije, jasno tamnija od ostalih razmaka. Bez nje se pretpostavljaju 2 decimale.
7. **Provere kvaliteta** (bilo koja ne prođe = najviše 60%, žuto): nema tačke, cifre < 20 px, razmak/visina van 0.5–0.65 (DY-F1: 0.56–0.58), upaljene cifre nejednako tamne (< 0.65). Razlog se prikazuje konobaru.

Rezultat na slikama vlasnika:
- 11.50 → **11.50** (100%);
- 26.45 → **26.45** (42–77%; „6“ ima odsjaj u uglu);
- 18.00 (mutno, odsjaj preko poslednje cifre) → pogrešno, ali uvek označeno kao nesigurno („raspored“, „kontrast“ ili „tačka“). Bez provera je davalo „6.77“ sa 100%.

U skeneru („Vaga + pivo“): ako je displej nađen, broj se čita sa njega, a natpisi na displeju se ne gledaju kao naziv piva. Bez displeja ostaje čitanje sa papira. Dijagnostika: `scale-done`, `cela-scena.jpg` (PRIVREMENO).

Testovi `scaleDisplay.test.js` (11): sintetička vaga (7 brojeva, nagib, senke ugašenih segmenata), šabloni cifara, razmak kad se cifre raspadnu, i 3 isečka displeja sa telefona (`__fixtures__/scale-displays.json`, samo displej, 1/2 veličine). Ukupno 162: 159 prolazi, 3 su `todo`.

Proba vlasnika na telefonu (2026-12-24, 7 slika): „solidno kad je slika jasna“.
- Tačno: 25.40 (Kozel, ×2, ali sa lažnim „kontrast“), 11.50 (×2, 55%).
- Pogrešno, ali žuto: 11.65 → „711.65“ (24%), 26.45 → „25.45“ (28%).
- Brojač (Cooler Manager, beli OLED): displej nije nađen, što je očekivano. Brojač se radi kasnije.
- **Uzrok razlike telefon/test:** slike sa telefona imaju ICC profil „Display P3“. Chrome ih pri crtanju u canvas preračuna u sRGB, a jarko zeleno se odseče (crveni kanal podloge → 0). Simulacija P3→sRGB u Node-u daje tačno iste rezultate kao telefon. Nijedan kanal (R+B, B, G, Y) to ne preživljava pouzdano.
- **Ispravka:** `decodeImage` u `KonobarScan.jsx` učitava sliku sa `createImageBitmap(file, { colorSpaceConversion: "none" })`, kao sirove piksele, isto kao testovi. Rezerva je `<img>`. Dijagnostika: `image-decode` (`raw: true/false`).
- Sa sirovim pikselima svih 5 slika displeja daje očekivano: 11.50, 26.45, 25.40 i 11.65 tačno, a mutno 18.00 nesigurno. Fixture ima 5 isečaka. Ukupno 164: 161 prolazi, 3 su `todo`.

Druga proba posle ispravke (2026-12-24): `image-decode raw: true` na telefonu.
- Tačno i 100%: 40.15 (Paulaner svetli) i 35.25 ×2 (Paulaner pšenični).
- 26.45 je tačno (43%, „6“ sa odsjajem), a mutno 18.00 nesigurno („tačka, raspored, kontrast“).
- Slika slikana **položeno** (1600×901, displeji uspravni) nije našla displej. Dodato: ako vodoravni displej nije nađen, slika se okreće za ±90° i uzima bolje čitanje (`rotate90`, `rotated` u rezultatu). Ta slika sada daje 21.50 (100%).
- Fixture ima 8 isečaka (+40.15, 35.25, položeno 21.50) i test za okret. Ukupno 168: 165 prolazi, 3 su `todo`.
- Vlasnik: „čita kako treba kad slika nije mutna, to je ok za sada“.

## Naziv piva sa slike vage (2026-12-24)
Odluka vlasnika: Stara cigla svetla i IPA se prepoznaju po boji priveska (beli / žuto-crni). Ostala piva imaju štampan papir, koji konobari stavljaju uspravno, ali on može da bude i pod uglom ili naopako.

Novi modul `src/utils/beerLabel.js` (6 KB, poseban chunk):
- **Papir se ne traži po svetlini.** U sirovim pikselima papir je ~90–125, kao čelik bureta, jer je ekspozicija za jarki displej. Zato se traže slova.
- `findTextLines`: tamni oštri delovi (Bradley, poluprečnik 20) slične veličine i blizu jedan drugom grupišu se u red. Iz glavnih osa piksela (`principalAxes`) dobija se ugao reda, pod bilo kojim uglom. Vaga (displeji + tastatura) se izuzima (`scalePanel`, 1.5× veličine displeja; displeji i uspravni, `findDisplays({ upright: false })`).
- `straightenLabel` ispravlja red u vodoravan položaj (oba položaja, 0° i 180°), a `binarize` ga pretvara u crno-belo lokalnim pragom (senka preko papira). Zatim Tesseract, PSM 6.
- `matchPrintedLabel` (`beerMatch.js`) poredi po rečima, ne ceo naziv:
  - komad reči od ≥4 slova („ANER“ u paulaner; 3 slova samo kod kratkih reči: koz-el, ipa);
  - reči sa papira („psenicni“ → psenica, „svetlo“ → svetla);
  - OCR zamene 2→z, 0→o, 1→l, 5→s;
  - reč koju ima samo jedno pivo vredi više.
  - Bira samo ako je skor ≥ 0.35 i ≥ 0.15 ispred drugog. Postojeći `matchBeer` (rukopis) se ne menja.
- `findStaraCiglaTag` (boja):
  - puna žuta oblast ≥ 1.8% slike = **IPA** (na slikama 4.0–4.4%; poklopci i okvir vage su < 1%);
  - veliki žuti „prsten“ (okvir ≥ 3% slike, popunjenost ≤ 0.2) = **svetla** (beli privezak sa žutim rubom; videno na 1 slici, pa samo predlog osim ako tekst kaže „stara cigla“).
- `combineBeerEvidence` spaja tekst i boju.

Rezultat na 8 slika vlasnika (OCR u Node-u, 0.3–0.9 s po slici):
- **sam tačno (5):** IPA ×2 (i položeno), Paulaner psenica ×2, Paulaner svetli (ukoso);
- **pita, tačno je prvo (2):** Stara cigla svetla (beli privezak), Kozel („KO2¥“);
- **pita, tačno je u ponudi (1):** Paulaner svetli sa odsečenim natpisom („…LANE R“), oba Paulanera izjednačena;
- **nijednom sam pogrešno.**

U skeneru: kad je vaga na slici, broj ide sa displeja, a naziv iz `readLabelBeer` (staro traženje u natpisima se preskače). Bez vage ostaje dosadašnje čitanje papira. Dijagnostika: `label-done` (redovi, privezak, tekstovi, kandidati).

Testovi `beerLabel.test.js` (16): ose, red slova pod uglom, izuzimanje vage, crno-belo sa senkom, boja i oblik priveska, komadi reči, Stara cigla svetla/IPA, i 8 pravih OCR čitanja (`__fixtures__/label-reads.js`). Ukupno 184: 181 prolazi, 3 su `todo`.

## Očekivanja
- Štampan tekst i jasna velika štampana slova čitaju se dobro. **Rukopis (pisana slova) Tesseract čita loše.** Ako je to bitno, sledeći korak je drugačiji model.
- Displej vage (7-segmentne cifre) može da bude težak za Tesseract. Proba sa „Samo brojevi“ to pokazuje pre nego što se gradi ostatak.

## Otvoreno
- [ ] Vlasnik: proba na telefonu sa papirom (štampana slova, rukopis, brojevi). Zabeležiti sigurnost i greške.
- [x] Odluka posle probe: Tesseract nije dovoljan za rukopis, pa se koristi sopstveni čitač cifara (gore).
- [ ] Vlasnik: proba novog čitača na telefonu (različiti brojevi, i lošiji rukopis).
- [ ] Veći model (16/32 filtera, elastična izobličenja) se trenira; uporediti ga sa malim na slikama sa telefona.
- [ ] Displej vage: verovatno 7-segmentne cifre, koje se razlikuju od rukopisa. Treba uslikati vagu i, ako je potrebno, dotrenirati model na segmentnim ciframa.
- [ ] Sledeće: izbor piva, čuvanje slike i rezultata na backendu, predlog adminu za potvrdu.
