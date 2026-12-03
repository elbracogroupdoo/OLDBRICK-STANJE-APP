# 001 — Poređenje DEV šeme sa EF entitetima
Tip: chore | Status: done | Okruženje: DEV (ref octnzauqwk…, provereno preko get_project_url)

## Cilj
Uporediti tabele/kolone/tipove/ključeve/veze u DEV Supabase bazi sa klasama u `Entities/` i `AppDbContext.OnModelCreating`. Samo čitanje, bez ikakvih izmena u bazi.

## Zahvaćeno (fajlovi)
- `backend/.../Entities/*.cs`, `backend/.../Data/AppDbContext.cs`
- DEV baza, šema `public` (list_tables + čitanje `pg_indexes`)

## Rezultat
Svih 11 tabela postoji i nazivi tabela i kolona se poklapaju sa Fluent mapiranjem. Nema viška tabela. **Ispravka:** `list_tables` je prijavio 0 redova, ali je to zastarela statistika Postgres-a. Stvarno stanje DEV-a (`SELECT count(*)`, 3. decembar 2026): 8 piva (TAB1), 17 naloga (TAB2), 128 stanja (TAB3), 1 korisnik. DEV dakle nije prazan. U `public` nema `__EFMigrationsHistory`, pa se šema vodi ručno.

| # | Tabela / entitet | Razlika | Težina |
|---|---|---|---|
| 1 | `users` / Users | Kolone `password_salt` i `updated_at` postoje u bazi, a nisu u entitetu (nisu mapirane). | srednja: proveriti da li se salt ikad koristi |
| 2 | `users` / Users | EF definiše unique indeks na `Username`, u bazi ga nema (samo `users_pkey`). Dupli username nije blokiran na nivou baze. | srednja |
| 3 | `inventory_reset_items` / InventoryResetItem | `inventory_reset_id` je `int4`, a entitet ima `long`. Nema FK ka `inventory_resets(id)` (koji je `int8`). | niska |
| 4 | `daily_cleaning_snapshots` / DailyCleaningSnapshot | `id` je `int4`, a entitet ima `long`. | niska |
| 5 | `TAB1`, `TAB2`, `TAB3` | `id`, `id_naloga`, `id_piva`, `id_stanja` su `int8` u bazi, a `int` u entitetima. Radi dok vrednosti staju u int. | niska |
| 6 | TAB2, TAB3_tocilice… | Kolone `numeric` u bazi (`total_*`, `vaga_izmereno_prosuto`, `prosuto_razlika`, `prosuto_jednog_piva`, `restocks.quantity`, `manjak`, `*_snapshot` u inventory_reset_items) su `float` u entitetima. Moguć gubitak preciznosti, a EF migracija bi ih videla kao drugačije. | niska |
| 7 | više tabela | Kolone `NOT NULL` u entitetu su `nullable` u bazi (npr. `TAB1.naziv_piva`, `restocks.id_naloga/id_piva/quantity`, `daily_cleaning_snapshots.IdNaloga`, `users.username/password_hash/role`). Baza ne brani NULL. | niska |
| 8 | DB ima, EF nema | Unique indeksi samo u bazi: `uq_tab2_datum`, `uq_shortage_nalog_piva`, `uq_restock_snap_nalog_piva`, `uq_cleaning_piva_datum_tocilica`. Takođe CHECK `broj_tocilica 1..8` i `tocilica >= 1`. Baza je stroža od modela, što je u redu, ali nije dokumentovano u kodu. | info |
| 9 | veze | U bazi je jedini FK `daily_cleaning_snapshots.IdNaloga → TAB2.id_naloga`. EF nema navigacije/FK nigde. Nema FK za `id_naloga`/`id_piva` u TAB3, TAB3_tocilice, restocks, shortage, restock_snapshots, niti za `inventory_reset_id`. | info |
| 10 | `daily_restock_snapshots` | EF ima `UpdatedAt` kao `ValueGeneratedOnAddOrUpdate`, a baza ima samo `DEFAULT now()`. Triggere nisam proveravao, pa `updated_at` verovatno ostaje na vremenu kreiranja. | proveriti |

Poklapa se: unique indeks `TAB3 (id_naloga, id_piva)`, `TAB3_tocilice (id_naloga, id_piva, tocilica)`, tačna imena kolona (uključujući `isActive` i `"IdNaloga"`), `datum` kao `date` (DateOnly), `timestamptz`, `real` ↔ `float` u `daily_*_snapshots`.

## Bezbednost (nalaz Supabase advisora)
RLS je **isključen** na 6 tabela: `inventory_reset_items`, `daily_beer_shortage`, `daily_restock_snapshots`, `inventory_resets`, `TAB3_tocilice`, `daily_cleaning_snapshots`. Sa anon ključem ih svako može čitati i menjati kroz Supabase API. Ovo je nalaz iz DEV-a, a PROD verovatno ima isto stanje (nije proveravano). Ništa nije menjano. Odluka o RLS-u (i politikama) je tvoja.

## Plan
Nema izmena. Moguće naknadne stavke (svaka posebno uz potvrdu pre DDL-a): RLS, unique na `users.username`, usklađivanje tipova (3, 4, 5, 6).

## Testovi
Nije primenjivo.

## Beleške / odluke
- Ref DEV-a potvrđen pre svakog poziva.
- Backend i migracije nisu pokretani.
