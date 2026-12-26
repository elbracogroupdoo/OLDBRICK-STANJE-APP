# 036 — Konobar: skener brojača (Cooler Manager, OLED displej)
Tip: feature | Status: in-progress | Okruženje: DEV

## Cilj
Konobar slika uređaj za brojanje piva (kese). Na njemu su nalepnica sa bar-kodom i serijskim brojem (npr. `SN: CM71101717`) i crni OLED displej sa belim tekstom:
```
L1: 6158,30   L5: 0.00
L2: 692,17    L6: 0.00
L3: 0.00      L7: 0.00
L4: 0.00      L8: 0.00
BR: 866826043530122
```
Aplikacija treba da pročita vrednost linije za pivo. Za sada je to **Haineken = uređaj CM71101717, linija L1**. L2 je zaostali brojač i nije bitan.

Odvojeno od skenera vage (032), ali u istom skeneru (`/konobar/skener`) i na isti način: sve u browseru, slika ne ide na server.

## Prva proba (2026-12-24, slika `…803254-cela-scena.jpg`, tačno L1 = 6158.30)
- SN sa nalepnice: Tesseract (PSM 7) je pročitao `SN: CM71101717` tačno.
- OLED: na pragu 128 se slova slepe, jer OLED „cveta“ u kameri. Na pragu ~235 (samo jezgro slova) dobija se `L1: 6168.30 L5: 0.00 / 2: 882.17 …`. Raspored je dobar, ali se cifre 5/6/8/0 mešaju: 6158 → 6168. Ni na uvećanom originalu cifra nije jasna.

## Plan
1. Pronaći OLED: crn pravougaonik sa svetlim tekstom (natpis kao u `beerLabel`, obrnute boje).
2. Čitati po položaju: mreža 4 reda × 2 kolone (L1–L4 levo, L5–L8 desno) i red BR. L1 je gornji levi, i kad OCR oznaku pročita kao „Li“ ili „12“.
3. Uređaj: SN sa nalepnice (OCR) ili bar-kod (`BarcodeDetector` u Chrome-u na Androidu). Mapa „uređaj + linija → pivo“ (za sada u kodu: CM71101717/L1 = Haineken).
4. Provera sa jučerašnjim brojačem: vrednost samo raste. Nesigurne cifre (5/6/8/0/3/9) se probaju, i bira se vrednost ≥ juče i u razumnom rasponu. Inače je žuto i konobar ispravlja. Treba endpoint za konobara (jučerašnje stanje), verovatno uz čuvanje očitavanja (vidi 035).
5. Bolja slika: bliže; po mogućstvu manja ekspozicija kamere za ovaj režim.

## Urađeno (tačka 3, 2026-12-24)
`src/utils/counterDisplay.js` (4 KB, poseban chunk):
- `findOled`: sitni svetli znakovi (osvetljenost ≥ 200) grupisani po blizini. Bira se grupa sa najviše redova, pa sa najviše znakova. Nalepnica (velika svetla površina) i krupan natpis „COOLER MANAGEMENT“ (manje redova) ne smetaju. Na pravoj slici: 5 redova, 46 znakova, 18 ms.
- `oledImage`: isečak uvećan na 330 px visine, crni znakovi na belom. Prag je 90% od 99.5. percentila (na slici 229), bar 180.
- `labelImage`: deo iznad OLED-a, gde je nalepnica.
- `parseCounterText`: vrednosti po **položaju** (red i = L(i+1) levo, L(i+5) desno). Oznake se ne čitaju („Li“, „12“, „LS“), red „BR“ se preskače. Decimalni znak je tačka ili zarez.
- `parseSerial`: „SN: CM71101717“, i sa O/I umesto 0/1. `COUNTER_LINES` (za sada u kodu): CM71101717 / L1 = Haineken. `counterReading`: uređaj + linija → pivo i vrednost.
- Na pravoj slici ceo tok daje **Haineken, L1 = 6168.30** (tačno 6158.30, poznata greška 5→6) i serijski broj tačno.

Skener: novi režim **„Brojač“** (cela slika, bez okvira):
- Tesseract na OLED-u čita samo znakove `L0123456789:.,BR ` (PSM 6), a na nalepnici sve.
- Prikaz: pivo (po uređaju i liniji; nepoznat uređaj = konobar bira), vrednost linije, svih 8 linija i isečci „Nalepnica (SN)“ i „Displej brojača“.
- Vrednost je **uvek žuta** (60%), sa porukom da cifre još nisu pouzdane.
- Dijagnostika: `counter-oled`, `counter-done`.

Testovi `counterDisplay.test.js` (7): tumačenje teksta (i pogrešne oznake), serijski broj, mapa uređaja, OLED na sintetičkoj slici uz nalepnicu i krupan natpis. Ukupno 191: 188 prolazi, 3 su `todo`.

Čeka: slike brojača izbliza (vlasnik), pa proba da li se 5/6 i 8/0 razlikuju.

## Druga proba (2026-12-24, 3 nove slike)
- **Tuborg = uređaj CM31102390, L1 = točilica 1, L3 = točilica 2** (vlasnik). `COUNTER_LINES` sada ima `{ beer, tap }` po liniji, a `counterReading` vraća sve linije uređaja. U skeneru se za Tuborg prikazuju obe točilice.
- SN tačno na obe oštre slike (CM71101717, CM31102390). Kod Haineken-a slikanog ukoso i izdaleka OLED je premali i uzeta je pogrešna grupa.
- Tuborg displej ima **sivu podlogu** i tanke znakove, bez oreola. Prag 222 (dobar za Haineken) ih raspada. Zato se OLED sada čita na 2–3 praga (`oledThresholds`: automatski, 205, 175) i uzima se čitanje sa najviše linija (`betterCounterRead`).
- **Cifre i dalje nisu pouzdane:**
  - Haineken: 6168.30 umesto 6158.30;
  - Tuborg: na pragu 170 „L1: 2062.30“ umesto 3082.39, a na drugim pragovima se gube decimalne tačke.
  - Znakovi su sitni (~16 px) i malo mutni; to je granica Tesseract-a za ovaj displej.
- Predlog za dalje: sopstveni čitač za font ovog displeja (font je stalne širine, kao kod 7-segmentnih cifara na vagi). Pravi uzorci već postoje:
  - Haineken: L1 6158.30, L2 692.17, BR 866826043530122;
  - Tuborg: L1 3082.39, L2 4765.82, L3 465.04, BR 860037057390305, PR 0.85 (L3 i ostalo potvrditi sa vlasnikom).
- Ukupno 193 testa: 190 prolazi, 3 su `todo`.

## Zahvaćeno (fajlovi)
- `src/utils/counterDisplay.js` (novo) + test, `src/pages/konobar/KonobarScan.jsx` (režim „Brojač“)

## Testovi
- OCR tekst → mreža L1–L8 (i sa pogrešnim oznakama „Li“, „12“, „LS“).
- Pronalaženje OLED-a i nalepnice na pravoj slici (isečak u fixture-u).
- Zamene nesigurnih cifara prema jučerašnjoj vrednosti.

## Beleške / odluke
- Vlasnik: skener brojača je poseban task (2026-12-24).
