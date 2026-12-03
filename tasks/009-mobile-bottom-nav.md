# 009 — Mobilni donji meni (bottom navigation) umesto hamburgera
Tip: ui | Status: done | Okruženje: DEV (samo frontend)

## Cilj
Na telefonu (ispod `md`, 768px) hamburger meni se menja donjom navigacijom sa ikonicama kao u modernim aplikacijama. Postojeće stranice se prebacuju u taj meni. Desktop (`md` i više) ostaje kao do sada. Prvi korak redizajna UI-a; sledeći task je nova stranica sa statistikama i analitikom.

## Zahvaćeno (fajlovi)
- Novo: `src/components/BottomNav.jsx` (donji meni, ikone iz već instalirane `lucide-react`).
- `src/components/Navbar.jsx`: uklonjen hamburger i padajući panel; na telefonu gore ostaju brend i ikonica Prijava/Odjava.
- `src/App.jsx`: `<BottomNav />` posle ruta.
- `index.html`: `viewport-fit=cover` (sigurna zona na telefonima sa urezom).
- `src/pages/Home.jsx`: visina prilagođena da donji meni ne pravi dodatni scroll.

## Plan
Stavke menija (5): Početna `/`, Unesi `/daily-reports`, Prethodni `/daybefore-report`, **Analitika** `/all-reports` (odluka vlasnika: nova statistika ide na mesto "Izveštaji"; ruta se zasad ne menja), Period `/weekly-reports`. Povezane stranice označavaju svoju stavku (`/daily-report/:id` i `/report-details` → Izveštaji, `/clearing-snapshots` → Unesi). Meni se ne prikazuje na `/login` i kad korisnik nije prijavljen. Kad dođe stranica sa analitikom, dobija svoju stavku (Početna se tada prebacuje na brend/logo gore).

## Testovi
Nema frontend test infrastrukture (vidi backlog). Provera: `npm run build`, ručno u browseru (širina < 768px i ≥ 768px).

## Beleške / odluke
- Bez novih paketa. Samo JS, Tailwind i postojeće komponente.
- `npm run lint` već pada na starim fajlovima (38 grešaka); novi fajlovi ne smeju da dodaju nove.
