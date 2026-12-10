# 018 — Ispravka podataka na PROD-u: četiri dana bez Pranja (+ popisi neaktivnih kesa)
Tip: chore | Status: zatvoreno bez izmena (odluka vlasnika 2026-12-09) | Okruženje: PROD (SQL pokreće vlasnik, Claude samo čita)

## Cilj
Dani u godini gde je brojač kese skočio zbog pranja linije, a Pranje nije uneto, daju lažne manjkove. Isto kao 26.08. (tada ispravljeno SQL-om: insert u `daily_cleaning_snapshots` i update `"TAB2"`).

Dani: **05.02., 17.03., 28.04., 18.06.** (proveriti jedan po jedan: pivo, brojač pre/posle, procenjen brojač posle pranja = brojač − POS prodato).

Dodatno (veza 014): redovi popisa sa `popis_pos = brojač` za neaktivne kese: Blank 03.09., Lav 03.05.

## Plan
1. Za svaki dan SELECT (read-only, `supabase-prod`; prvo `get_project_url` i provera ref `jhyfrkxlqcvmzfovnqvh`): stanja, TAB2, TAB3, `daily_cleaning_snapshots`, restocks.
2. Napisati tačan SQL (insert Pranje + update TAB2/TAB3 + `daily_beer_shortage`) i **sačekati potvrdu** vlasnika. Vlasnik ga pokreće sam.
3. Alternativa: ne ispravljati istoriju, već samo sprečiti ubuduće (015) i označiti dane u Analitici.
4. Pre izmene: CSV izvoz tabela (vlasnik; free Supabase nema backup).
5. Posle izmene: Analitika za godinu, provera da se zbir i dnevna vrednost poklapaju sa Analytics računom (isti zbir kao uskladištene TAB2 vrednosti).

## Beleške / odluke
- Ne menjati merenja (vaga/POS); samo dodati Pranje snapshot i izvedene totale.
- Vlasnik je rekao "to ćemo da razmotrimo": nije odlučeno.

## Odluka (2026-12-09)
**PROD podaci se ne menjaju.** Istorija ostaje kakva jeste. Cilj je prevencija: upozoriti korisnika u trenutku unosa, da se iste greške ne ponove.

Razlozi i kontekst (vlasnik):
- Blank i Lav su ugašeni pri prelasku na jednu kesu sa više točilica i ne vraćaju se u prodaju. Pogrešan PROGRAM u njihovom stanju (2089,73 / 218,83) zato nema posledice ubuduće, nego samo kozmetiku u "Šta je popis ispravio".
- Dani oko 12.–13.11. su posledica pokušaja osoblja da ručno "ispegla" stanje i ne mogu se pouzdano rekonstruisati.

Pokrivenost prevencijom:
| Slučaj | Zaštita |
|---|---|
| 26.08. reset brojača bez Pranja | 013 |
| 05.02., 17.03., 28.04., 18.06. pranje bez Pranja (≈ 232 L lažnog manjka) | 015 |
| Popis neaktivne kese (03.09. Blank, 03.05. Lav) | 014 (ispravka u kodu) |
| 25.10. dan bez unosa | 016 |
| 26.10. popis koji nije evidentiran | 017 |

Analiza pre odluke (za referencu): ispravka 4 dana sa Pranjem mogla je ići kroz aplikaciju (dugme Pranje + "Sačuvaj izmene", manjak se čuva po danu). Za Blank i Lav bi trebalo menjati i sve kasnije redove (≈ 70), jer bi ispravka samo popisa pomerila grešku na sledeći dan.
