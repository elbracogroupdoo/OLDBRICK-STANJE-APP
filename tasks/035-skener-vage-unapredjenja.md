# 035 — Skener vage: unapređenja čitanja displeja
Tip: feature | Status: todo | Okruženje: DEV

## Cilj
Čitač zelenog displeja vage (task 032, `src/utils/scaleDisplay.js`) radi dobro kad je slika oštra. Ovaj task je za kasnije: da i mutne slike i retke greške budu uhvaćene pre nego što se broj sačuva.

## Plan (po prioritetu)
1. **Provera sa jučerašnjim stanjem.** Radi se zajedno sa čuvanjem očitavanja i predlogom adminu.
   - Pročitani broj se poredi sa jučerašnjom vagom tog bureta (`day-before-states`, uz dopunu i popis kao u dnevnom obračunu).
   - Ako je veći od jučerašnjeg bez dopune, ili je potrošnja nerealno velika, broj postaje žut iako je čitač siguran.
   - Pročitati `DailyBeerStateService`, `RestockService` i `ProsutoService` pre izmene.
2. **Više snimaka odjednom.** Kamera napravi 3 slike za redom (`CameraCapture`), svaka se pročita, a uzima se broj oko kog se slažu bar dve. Ako se ne slažu, broj je nesiguran. Pomaže kod mutnih slika. Probati na telefonu (brzina, memorija).
3. **Uputstvo u kameri.** Kratka poruka konobaru, npr. „displej neka bude bliže, pravo i bez odsjaja“. Odsjaj i mutnoća su jedini pravi problemi viđeni u probi.

## Zahvaćeno (fajlovi)
- `src/utils/scaleDisplay.js`, `src/pages/konobar/KonobarScan.jsx`, `src/pages/konobar/CameraCapture.jsx`
- za tačku 1 i backend (jučerašnje stanje)

## Testovi
- Tačka 1: testovi za pravilo (manje/veće od juče, sa dopunom i bez nje).
- Tačka 2: test glasanja (3 čitanja → broj ili nesigurno).
- Postojeći `scaleDisplay.test.js` (fixture `__fixtures__/scale-displays.json`, 8 isečaka) mora da ostane zelen.

## Beleške / odluke
- Stanje 2026-12-24: oštre slike daju tačan broj (11.50, 25.40, 11.65, 40.15, 35.25, 21.50 položeno), a mutna 18.00 je označena kao nesigurna.
- Slike sa telefona su u „Display P3“; čitati sirove piksele (`colorSpaceConversion: "none"`), vidi 032.
