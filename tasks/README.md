# Tasks

Ovde se vodi ceo posao. Jedan task = jedan fajl `NNN-kratko-ime.md`.

- Novi zadaci se prvo upisuju u **`000-backlog.md`**.
- Kad se task započne, napravi se njegov fajl iz šablona ispod, a u backlogu se označi `[~]` (u toku) / `[x]` (gotovo) i dodaje link.
- Tipovi: `feature`, `bug`, `test`, `ui` (redizajn), `chore`.

## Šablon
```md
# NNN — Naslov
Tip: feature | Status: todo/in-progress/done | Okruženje: DEV

## Cilj
## Zahvaćeno (fajlovi)
## Plan
## Testovi
## Beleške / odluke
```

Pravilo: ništa se ne testira niti migrira na PROD bazi — samo DEV.
