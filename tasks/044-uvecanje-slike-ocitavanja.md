# 044 — Uvećanje slike očitavanja na dupli klik (admin)
Tip: ui | Status: done (čeka proveru u UI) | Okruženje: DEV

## Cilj (vlasnik, 2026-12-26)
U modalu „Unos dnevnog stanja (skener)“, kad admin otvori sliku, dupli klik uvećava sliku, ponovni dupli klik je vraća.

## Urađeno (samo front)
- `utils/imageZoom.js`: `containedRect` (deo `<img>` koji zauzima slika kod `object-contain`) i `zoomAt` (veličina uvećane slike ×2,5 i scroll da kliknuta tačka bude u sredini, bez izlaska van slike).
- `ReadingImageModal.jsx`: dupli klik uvećava oko kliknute tačke, uvećana slika se pomera scroll-om (miš, točkić, prst); ponovni dupli klik vraća. Okvir zadržava visinu, kursor lupa +/−, u zaglavlju „Dupli klik: uvećaj / smanji“.
- Isti prozor koristi i stranica „Očitavanja“, pa radi i tamo.
- Testovi: `imageZoom.test.js` (3). Frontend 224 (221 prolazi, 3 todo); lint i build OK.
