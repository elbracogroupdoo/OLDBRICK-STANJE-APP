# 013 — Upozorenje kad je brojač kese manji od jučerašnjeg
Tip: feature | Status: done | Okruženje: DEV (samo frontend); uzrok pronađen u PROD podacima (readonly)

## Cilj
Sprečiti grešku iz PROD-a od 26.08.2026.: brojač Tuborga (kesa) pao je za 2586,80 (reset/zamena brojača) bez unetog "Pranja", pa je dan dobio vagu −2548 L i odstupanje +2576 L, a Analitika za godinu +2011 L manjka (stvarno oko −580 L). Ispravljeno ručno u PROD bazi (zapis o pranju + totali za dan 392); ovo je prevencija.

## Zahvaćeno (fajlovi)
- Novo: src/utils/counterCheck.js (čista funkcija checkKesaCounter + tekstovi) i src/utils/counterCheck.test.js (9 testova, ugrađeni Node test runner, bez novih paketa).
- src/components/SaveDailyReportStates.jsx: upozorenje ispod polja za brojač (jedan brojač i po točilici) i potvrda pri čuvanju (unos i izmena), window.confirm kao i kod brisanja naloga.
- package.json: skripta 
pm test.

## Ponašanje
- Samo za pivo tipa **Kesa**; poredi se uneti brojač sa jučerašnjim (po točilici kad ih ima).
- "Juče" vrednost već uzima u obzir **Pranje**, pa upozorenja nema posle unetog Pranja.
- Upozorenje (žuta poruka) se vidi odmah dok se kuca. Pri čuvanju se prikaže potvrda sa spiskom piva; odbijanje prekida čuvanje bez ikakvog upisa. Čuvanje i dalje moguće uz potvrdu (npr. ispravka greške u kucanju).
- Prazno ili neispravno polje, i vrednosti jednake ili veće od jučerašnjih: bez upozorenja.

## Provera
- 
pm test: 9 prolazi. 
pm run build prolazi, lint bez novih poruka (u SaveDailyReportStates.jsx ostale su samo stare).
- Headless Chrome na DEV-u (tamna i svetla tema): izmena dana → niži brojač → upozorenje; "Sačuvaj" → potvrda sa tačnim tekstom; odbijena potvrda = 0 upisa (POST/PUT/PATCH/DELETE); veći brojač → nema upozorenja.
- Upozorenje za više točilica pokriveno jediničnim testovima (nije ručno probano u browseru).

## Beleške / odluke
- Odluka vlasnika: svaki sledeći commit ide na granu development.
- Prevencija nije "tvrda": ne blokira čuvanje, samo traži potvrdu.
