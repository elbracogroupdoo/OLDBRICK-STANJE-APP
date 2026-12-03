# 011 — Svetla/tamna tema, objašnjenja uz procente, boje tooltipa grafika
Tip: ui | Status: done (commit-ovano na development) | Okruženje: DEV (samo frontend)

## Cilj
1. Promena teme cele aplikacije (tamna i svetla).
2. Objašnjenje uz procente u Analitici: na telefonu klikom/dodirom, na desktopu prelaskom miša.
3. Tooltip grafika manjka: negativna vrednost crvena, pozitivna zelena (ranije crni tekst).

## Zahvaćeno (fajlovi)
- Novo: `src/theme/theme.js` (tema + hook `useTheme`), `src/components/ThemeToggle.jsx` (sunce/mesec), `src/components/analytics/InfoTip.jsx`.
- `src/index.css`: pravila za svetlu temu (`html[data-theme="light"]`).
- `index.html`: mala inline skripta postavlja temu pre iscrtavanja (bez treptanja).
- `src/components/Navbar.jsx`: dugme za temu (desktop i gornja traka na telefonu).
- `src/components/analytics/SummaryCards.jsx` (procenti + objašnjenje), `TrendCharts.jsx` (boje po temi, obojen tooltip manjka).

## Kako radi svetla tema
Aplikacija je pisana za tamnu pozadinu (`text-white`, `bg-white/5`...). Tailwind te klase gradi preko promenljive `--color-white`, pa je u svetloj temi preusmerena na tamno "mastilo": tekst postaje taman, a prelivi tamni providni slojevi. Fiksne hex boje (pozadine `#20242B`, `#2A2F36`, `#1f2937`; žuti akcenat `#FACC15` kao tekst), svetle nijanse teksta (zelena/crvena/žuta/plava) i dugmad u punoj boji imaju posebna pravila u `index.css`. **Tamna tema je nepromenjena.** Izbor se pamti u `localStorage` ("theme"); podrazumevano je tamna.
Ograničenje: nove komponente sa hex bojama koje nisu u `index.css` neće se prilagoditi svetloj temi dok se pravilo ne doda.

## Provera
Headless Chrome (telefon 390px, desktop 1280px), obe teme: Početna, Analitika, Unesi, Prethodni, Period; prekidač teme radi u oba smera i pamti izbor posle osvežavanja; objašnjenje se otvara dodirom/hoverom i zatvara dodirom van, Esc ili odlaskom miša; tooltip manjka crven/zelen. Lint čist na novim fajlovima, `npm run build` prolazi.

## Beleške / odluke
- Nisu prolazili svi ekrani koji traže podatke (npr. pojedinačni izveštaj, modali); proveriti pri sledećem pregledu u svetloj temi.
- Kalendar na stranici "Unesi" prikazuje mesec ćirilicom (sr-RS u postojećem kodu); nije menjano.
