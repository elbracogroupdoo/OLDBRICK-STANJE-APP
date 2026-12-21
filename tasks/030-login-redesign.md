# 030 — Moderna i responsive Login stranica
Tip: ui | Status: in-progress | Okruženje: DEV

## Cilj
Zahtev vlasnika (2026-12-15): pre rada na USER (konobar) delu, Login stranica treba da bude moderna i potpuno responsive. Prvi korak ka feature-u „konobar slika vagu → admin potvrđuje“.

## Zahvaćeno (fajlovi)
- `src/pages/Login.jsx`

## Urađeno
- Forma je centrirana na celom ekranu, sa blagim žutim sjajem u pozadini.
- Iznad kartice su logo (ikonica piva na žutom), „Dobrodošli“ i ime aplikacije.
- Kartica je u stilu aplikacije (`bg-[#2A2F36]`, `rounded-2xl`). Na telefonu je uža i sa manjim razmacima.
- Polja imaju ikonice (korisnik, katanac), visinu 48 px (lako za prst) i žuti fokus. Tekst je 16 px, pa iOS ne zumira pri unosu.
- Lozinka ima dugme za prikaz/sakrivanje.
- Korisničko ime: bez autokorekcije i velikog početnog slova na telefonu.
- Glavno dugme je `btn("primary", "lg")`. Dok traje prijava prikazuje se spinner.
- Greška se prikazuje sa ikonicom (`role="alert"`).
- Tekstovi su na srpskom.
- Svetla tema radi preko postojećih preslikavanja boja u `index.css`.
- Logika prijave se nije menjala: isti poziv `login` i isto preusmerenje nazad (029). U 031 je dodato preusmerenje po ulozi.

## Testovi
- `npm run build` prolazi.
- `eslint src/pages/Login.jsx` je bez grešaka.
- Logika se nije menjala, pa nema novih jedinica za test.

## Beleške
- `#root` u `App.css` ima padding 2rem (ostatak Vite šablona, backlog). Visina je zato `calc(100dvh - 4rem)`. Kad se `App.css` sredi, ovo treba ispraviti.

## Otvoreno
- [ ] Vlasnik: pregled na telefonu i računaru, u obe teme.
