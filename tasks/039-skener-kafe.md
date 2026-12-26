# 039 — Konobar: skener vage za kafu
Tip: feature | Status: in-progress | Okruženje: DEV

## Cilj (vlasnik, 2026-12-25)
Merenje kafe po uzoru na vagu i brojač: konobar slika vagu za kafu, skener pročita grame, konobar proveri i pošalje (task 037).
- Vaga: sivi LCD bez pozadinskog svetla, crne 7-segmentne cifre, „Max 5000g e=1g“. Prva slika: **1605 g** (potvrdio vlasnik), slikano položeno.
- Jedinica: **grami**, bez decimala (tako se upisuje u dnevni unos).
- Tara (posuda mlina na vagi): još nepoznato, vidi [041](041-tara-umanjenje.md). Za sada se šalje tačno ono što piše na vagi.

## Urađeno (2026-12-25, DEV)
- `utils/coffeeScale.js`:
  - displej je tamniji od čelika i slabog kontrasta (cifra ~56, podloga ~86), pa ga ne nalazi postojeći čitač (traži zeleno svetlo);
  - lokalni prag (Bradley) u 3 veličine okvira (displej može biti blizu ili daleko);
  - kandidati: **okvir LCD-a** (tamni šuplji pravougaonik; cifre se dodiruju sa okvirom, pa se čita unutrašnjost) i rezervno red od 2+ cifara;
  - čitanje istim čitačem segmenata kao zelena vaga, ali segmenti iz maske, ne iz tamnoće: ugašeni segmenti se na ovom LCD-u naziru (ugašen „b“ kod 6 = 0.31), pa je 6 bila čitana kao 8;
  - 4 položaja (0, ±90, 180); ocena: sigurnost, bez problema, dužina broja, čitanje unutar okvira, a iznad 5000 g i vodeća nula su kazna. Na pravoj slici: tačno 1605 = 2.1, najbolje pogrešno („38“ naopako) = 1.64.
- `scaleDisplay.readDisplayDigits`: opcija `{ integer, pitchRatio }` (bez decimalne tačke). Zelena vaga se ne menja (17/17 testova).
- Skener: režim **„Kafa“** (cela slika, bez okvira). Artikal „Kafa“ se bira sam (konobar može da promeni), vrednost u gramima bez decimala, šalje se kao `vaga` za artikal Kafa.
- Admin (modal skenera i „Očitavanja“): red Kafa ima oznaku „KAFA (g)“ i vrednost bez decimala.
- Testovi: `coffeeScale.test.js` (prava slika 1605 u 3 položaja, prazna slika, ceo broj bez tačke), fixture `__fixtures__/coffee-scale.json` (isečak, pola rezolucije, 114 KB). Frontend 205 prolazi.

## Druga slika (2026-12-25, sa telefona)
- Uspravno, oštro, **1244 g**. Ugao nije bio problem: okvir LCD-a je nađen, unutra je pročitano „1244“, ali ispred je stajala lažna cifra od ostatka leve ivice okvira („21244“, nesigurno), pa je pobedilo pogrešno „76“ (naopako, mrlja na čeliku).
- Popravka: uklanja se sve što dodiruje levu ivicu unutrašnjosti okvira (cifre je nikad ne dodiruju: levo su strelica i prazan prostor). Jednocifreno čitanje dobija manju ocenu (posuda mlina je sama teža od 9 g).
- Sada: 1244 = 2.1 (sledeće 1.7), 1605 i dalje 2.1. Fixture ima obe slike (203 KB); frontend 207 testova prolazi.

## Sledeće
- Još slika vage za kafu (vlasnik šalje): različite vrednosti, svetlo, uglovi, odsjaj. Proveriti i vrednosti sa jednom/dve cifre i sa 0 na početku/kraju (naopako 1200 = „0021“).
- Probati na telefonu (port 4174) i pogledati log `coffee-done` (views: šta je pročitano u svakom položaju).
