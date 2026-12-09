# 017 — Upozorenje: unos liči na popis, a popis nije evidentiran
Tip: feature | Status: todo | Okruženje: DEV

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
