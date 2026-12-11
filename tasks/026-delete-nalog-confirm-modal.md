# 026 — Prozor za potvrdu brisanja naloga
Tip: ui | Status: done (na dev-u, čeka main) | Okruženje: DEV

## Cilj
Zahtev vlasnika (2026-12-11): kad se briše nalog, potvrda treba da bude prozor u istom stilu kao ostali, a ne sistemski `window.confirm` iz browsera.

## Zahvaćeno (fajlovi)
- `src/components/ui/ConfirmModal.jsx` (nov): zajednički prozor za potvrdu opasne radnje.
- `src/components/SaveDailyReportStates.jsx`: „Obriši nalog“ otvara prozor umesto `window.confirm`.
- `src/pages/DailyReports.jsx`: prosleđuje `datum` da bi se u prozoru video datum naloga.
- `src/components/ManageBeersModal.jsx`: isti prozor za brisanje piva.

## Urađeno
- Izgled je isti kao kod ostalih prozora (`modalPanel`, `modalBackdrop`, `btn`):
  - crvena ikonica upozorenja u krugu;
  - naslov „Obrisati nalog?“;
  - tekst „Nalog za 10.12.2026. biće obrisan.“;
  - napomena da se brišu i uneta stanja i dodate količine za taj dan i da se to ne može poništiti. To je provereno u `DailyBeerStateService.DeleteReportAsync`.
- Dugmad su „Otkaži“ i „Obriši nalog“ (crveno).
- Dok brisanje traje, dugme piše „Brišem…“ i oba dugmeta su isključena.
- Ako brisanje ne uspe, greška se vidi u prozoru i on ostaje otvoren, pa može ponovo. Ranije se greška upisivala u `msg`, koji se nigde ne prikazuje.
- Zatvara se klikom van prozora, na „Otkaži“ ili tasterom Esc, ali ne dok brisanje traje. „Otkaži“ je fokusirano, da Enter slučajno ne obriše.
- Posle uspešnog brisanja ponašanje je isto kao pre: datum više nije izabran (025).
- Logika brisanja se ne menja: isti `onDelete` → `deleteDailyReport`.

**Brisanje piva** (zahtev vlasnika, `ManageBeersModal.jsx`)
- „Obriši“ kod piva otvara isti `ConfirmModal` umesto `window.confirm`.
- Tekst je „Pivo **Naziv** biće obrisano.“, uz napomenu da se može obrisati samo pivo bez istorije (nalozi, popisi, dopune), a da se takvo pivo umesto toga deaktivira. To je provereno u `BeerService.DeleteBeerAsync`.
- Ako server odbije brisanje, na primer zato što pivo ima istoriju, njegova poruka se prikazuje u prozoru za potvrdu. Ranije se prikazivala ispod kartice piva; taj blok je uklonjen jer bi bio duplikat.
- Prozor se renderuje pored panela „Upravljanje pivima“, a ne unutar njega, pa ga skrol panela ne seče.
- Logika je ista: `deleteBeer`, uklanjanje iz liste, `onSaved`.

## Testovi
- Ovo je čist UI, bez logike koja bi se testirala kroz `node --test`. Za testove React komponenti ne postoji infrastruktura (backlog: Vitest + Testing Library).
- `npm run build` prolazi.
- Lint: `ConfirmModal.jsx` i `ManageBeersModal.jsx` su čisti, a `SaveDailyReportStates.jsx` (9) i `DailyReports.jsx` (3) imaju isti broj starih grešaka kao pre.

## Otvoreno
- [x] Vlasnik: pregledano, odobreno za dev (2026-12-11).
- [ ] Merge na main i provera na Vercel-u.
- [x] Isti stil za upozorenja pri čuvanju stanja, urađeno u [027](027-save-warnings-and-progress-ring.md) (`confirmCounterDecreases`, `confirmNoChangeDay`, `confirmInventoryLike`).
