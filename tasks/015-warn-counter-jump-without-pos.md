# 015 — Upozorenje: brojač kese skočio, POS nije (nedostaje Pranje)
Tip: feature | Status: done | Okruženje: DEV

## Cilj
Pri unosu dnevnog stanja upozoriti kad brojač kese poraste mnogo više nego što je POS prodao. To je tipičan znak da je rađeno pranje linije, a nije uneto "Pranje" (početni brojač posle pranja). Bez toga voda kroz brojač postaje lažni manjak.

Stvarni primer (PROD, četvrtak 05.02.):
| Pivo | Promena brojača | POS prodato |
|---|---|---|
| Tuborg | +32,37 L | 2,80 L |
| Lav | +28,43 L | 3,00 L |
| Blank | +24,54 L | 1,80 L |
Dan je pokazao odstupanje −77,29 L. Sutradan dopuna oko 60 L (POS porastao).

Kontraprimer (ne sme alarmirati): subota 25.04. Tuborg brojač +33,74 L, POS −30,80 L (razlika 2,9 L, stvaran promet).

Ostali dani sa istim obrascem (pregledati redom): 17.03., 28.04., 18.06. (za četiri pranja vidi 018).

## Zahvaćeno (fajlovi)
- `frontend/.../src/utils/counterCheck.js` (+ `counterCheck.test.js`) — nova funkcija pored `checkKesaCounter`, isti stil.
- `frontend/.../src/components/SaveDailyReportStates.jsx` — prikaz upozorenja i potvrda pri čuvanju, kao u 013 (`confirmCounterDecreases`).
- Trebaju podaci "juče": brojač i POS juče (već postoje `prevVaga`, POS juče proveriti da li stiže).

## Plan
1. Pravilo: `(brojač_danas − brojač_juče) − (POS_juče − POS_danas) > prag` (predlog 8 L; normalni dani imaju razliku ispod 1–2 L). Prag proveriti na celoj godini preko `supabase-prod` MCP (samo SELECT).
2. Preskočiti ako je uneto Pranje za tu kesu tog dana ili restock (dopuna menja POS).
3. Tekst: "Tuborg: brojač +32,37 L, a POS −2,80 L. Ako si prao liniju, unesi Pranje sa brojačem posle pranja."
4. Samo upozorenje (potvrda), bez blokiranja unosa.

## Testovi
- `counterCheck.test.js`: slučaj 05.02., kontraprimer 25.04., dan sa Pranjem, dan sa dopunom, multi-tap (po točilici).

## Beleške / odluke
- Pre koda proveriti da li je POS već upoređen sa brojačem za kese sa više točilica.
- Osoblje potvrditi: da li se linije peru i na dane isporuke (hipoteza obrasca).
- "Juče" vrednosti (`GetDayBeforeStates`) već sadrže Pranje (`PrevVaga` = brojač posle pranja) i dopunu (`PrevPos` iz restock snapshot-a). Zato tačka 2 iz plana radi sama od sebe, bez posebne provere.
- **Prag (2026-12-08), provereno na PROD-u samo SELECT-om**, 1185 dana × kesa za 2026. Izuzeti su dani sa Pranjem i dani posle popisa.
  - Višak = (brojač danas − juče) − (POS juče + dopuna − POS danas). 1138 dana ima višak ispod 2 L.
  - Sva 4 dana bez Pranja imaju višak 11,5–30,4 L po kesi, što je 46–100% promene brojača.
  - Samo apsolutni prag od 8 L bi lažno alarmirao jake dane (26.10. Tuborg: +87,48 / POS 74,80, višak 12,68, ali to je samo 14%).
  - **Pravilo: višak ≥ 10 L i višak ≥ 40% promene brojača.** Na 2026. to daje 16 upozorenja: 12 kesa-dana bez Pranja, 10.07. Blank (verovatno takođe pranje) i 3 anomalije (02.04. i 30.10. POS porastao bez dopune, 13.11. +238 L). Lažnih upozorenja na običnim danima nema.
- Prazan POS, prazan brojač ili nisu unete sve točilice → nema provere.

## Urađeno
- `src/utils/counterCheck.js`: `checkCounterJumpWithoutPos`, `counterJumpLine`, `JUMP_HINT`, konstante `JUMP_MIN_LITERS` / `JUMP_MIN_SHARE`.
- `src/utils/counterCheck.test.js`: 11 novih testova (05.02., najblaži dan 28.04., kontraprimer 25.04., jak dan 26.10., ispod praga 17.07., Pranje, dopuna, prazna polja, multi-tap zbir, nepotpune točilice, tekst). `npm test` daje 20/20.
- `SaveDailyReportStates.jsx`: žuto upozorenje ispod polja dok se kuca. Pri čuvanju (unos i izmena) jedna zajednička potvrda za 013 i 015. Ništa se ne blokira.
- `npm run build` prolazi. Lint je bez novih poruka (stare u `SaveDailyReportStates.jsx` ostaju).
- Ručna provera u UI na DEV-u (vlasnik, 2026-12-09), nalog 22.11., Haineken: upozorenje pri +30 / POS 2, nestaje pri POS 28, potvrda pri čuvanju (Otkaži ne upisuje ništa), posle unetog Pranja nema upozorenja. Svih 5 koraka OK.
