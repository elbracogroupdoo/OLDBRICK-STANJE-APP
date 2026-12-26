# 041 — Tara: umanjenje izmerene vrednosti (bure, posuda za kafu, …)
Tip: feature | Status: todo (otvoreno, čeka informacije) | Okruženje: DEV

## Cilj (vlasnik, 2026-12-25)
Za sve načine merenja treba ostaviti mogućnost da se vrednost sa slike umanji za određenu količinu: bure piva samo po sebi ima težinu, verovatno i posuda za kafu. Vlasnik javlja tačne vrednosti kada ih dobije; do tada se šalje tačno ono što piše na vagi/brojaču.

## Otvorena pitanja
- Koje vrednosti (po pivu? po tipu bureta? posuda za kafu?) i da li se menjaju (novo bure, druga posuda).
- Gde se oduzima: pri slanju (konobar vidi neto), pri upisu u dnevno stanje (AUTO/MANUAL, 037/038) ili samo u prikazu.
- Da li postojeći ručni unos već računa sa bruto vrednostima (proveriti `DailyBeerStateService` / potrošnja pre izmene).

## Napomena
Očitavanje čuva i prepoznatu i poslatu vrednost (037), pa se tara može primeniti i naknadno.
