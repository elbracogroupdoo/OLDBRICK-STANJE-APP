# 018 — Ispravka podataka na PROD-u: četiri dana bez Pranja (+ popisi neaktivnih kesa)
Tip: chore | Status: todo (odluka vlasnika) | Okruženje: PROD (SQL pokreće vlasnik, Claude samo čita)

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
