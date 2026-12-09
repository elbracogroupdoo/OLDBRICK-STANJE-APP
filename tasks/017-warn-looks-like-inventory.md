# 017 — Upozorenje: unos liči na popis, a popis nije evidentiran
Tip: feature | Status: done | Okruženje: DEV

## Cilj
Kad kod većine bureta POS postane tačno jednak vagi, to je popravka POS-a (popis). Ako popis nije evidentiran, korekcija se računa kao potrošnja i pravi lažni manjak ili višak tog dana.

Stvarni primeri (PROD):
- Ponedeljak 26.10.: 5 od 9 bureta POS == vaga (Stara cigla svetla vaga 85,00→24,05, POS 104,45→24,05; Paulaner svetli vaga 120,70→76,95, POS 128,95→76,95). Popisi su evidentirani samo 01.10. i 06.11. Posledica: manjak +53,37 L.
- 03.04.: POS pao za tačno 20,00 L kod Paulaner svetlog, +28,71 L.

## Zahvaćeno (fajlovi)
- `frontend/.../src/utils/` — nova funkcija + test.
- `frontend/.../src/components/SaveDailyReportStates.jsx` — upozorenje pri čuvanju.
- Veza sa "Popis" tokom (`CreateInventoryDate`) i task 014.

## Plan
1. Pravilo: broj bureta (bez kesa) kod kojih je uneti POS == uneta vaga (±0,05) ≥ prag (predlog 4 od 9, proveriti na godini preko SELECT-a na PROD MCP-u), a juče se razlikovali.
2. Ne upozoravati u danu popisa niti ako je popis već evidentiran za taj datum.
3. Tekst: "N bureta ima POS = vaga. Ako si radio popis, evidentiraj ga (dugme Popis), da razlika ne bude upisana kao manjak ovog dana."
4. Napomena korisniku: u polje POS uneti stanje pre poravnanja u POS programu.

## Testovi
- Node test: 5/9 jednako → upozorenje; 1/9 → bez; dan popisa → bez.

## Beleške / odluke
- Mogući lažni alarmi kad je manjak i POS blizu nuli (prazno bure); isključiti bureta sa vagom/POS ispod praga.
- **PROD provera (2026-12-09, samo SELECT):**
  - Posle svakog popisa sledeći dan ima 2–6 bureta sa POS = vaga. To nije greška: popis postavlja POS = vaga, a bure koje se ne toči ostaje jednako. Zato "juče" mora biti stanje iz popisa. `prevMap` (`GetDayBeforeStates`) to već jeste.
  - Sa takvim "juče": 26.10. ima **5** bureta "postalo jednako", a svaki drugi dan u 2026. **najviše 1**. **Prag: ≥ 3 bureta.** Na 2026. upozorenje dobija samo 26.10.
  - Na dane popisa osoblje unosi POS pre poravnanja (0–1 jednako), što je ispravan tok. **Tačka 2 nije implementirana:** upozorenje na dan popisa bi bilo opravdano ako je unet poravnat POS, a u suprotnom se ionako ne pojavljuje.
  - Bureta sa vagom i POS-om ispod 1 L se ne broje (prazno bure). Kese i kafa se ne broje.
- Primer 03.04. (POS pao za tačno 20,00 L) je drugi obrazac i ovo pravilo ga ne hvata. Kandidat za listu sumnjivih dana u 019.

## Urađeno
- `src/utils/dayCheck.js`: `inventoryLikeBeers`, `inventoryLikeText`, `INVENTORY_LIKE_MIN_BEERS = 3`, tolerancija 0,05.
- `src/utils/dayCheck.test.js`: 6 novih testova (26.10., 1–2 bureta, dan posle popisa, prazna bureta i kese, prazna polja, tekst). `npm test` daje 34/34.
- `SaveDailyReportStates.jsx`: `confirmInventoryLike()` pri unosu i pri izmeni, posle provera 013/015 i 016. Samo potvrda.
- `npm run build` prolazi. Lint je bez novih poruka.
- Tekst poruke je pojednostavljen na zahtev vlasnika: reči sa ekrana (PROGRAM/VAGA), pitanje "Da li je danas rađen popis?" i za svaki odgovor koje dugme da se klikne.
- Ručna provera u UI na DEV-u (vlasnik, 2026-12-09): 26.11. normalan dan bez potvrda; 27.11. sa 4 bureta → poruka, sa 3 → poruka, sa 2 → bez poruke. OK.
