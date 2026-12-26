# 040 — Konobar: skener prosutog piva (kanta)
Tip: feature | Status: in-progress | Okruženje: DEV

## Cilj (vlasnik, 2026-12-25)
Merenje prosutog piva po uzoru na vagu i brojač. Prosuto je **jedna vrednost za ceo dan** (polje „PROSUTO (kanta)“ u dnevnom unosu), u **litrima sa jednom decimalom** (npr. 2,5).

## Slike (prva, 2026-12-25)
- Bela kanta sa ručno farbanim oznakama litara (3L, 4L, 5L, 6L, 7L; niže su potopljene), utisnute cifre se jedva vide.
- Slike 1 i 2 su ista slika (2 je zum). Konobar je upisao **2,5 L**; pivo sa penom je ispod oznake 3L.
- Razmaci oznaka u slici nisu jednaki (perspektiva, kanta se širi ka vrhu): slika 1 ~270/265/260/200 px između 7-6-5-4-3.

## Predlog pristupa
1. Na slici naći tamne oznake jednu ispod druge i liniju gde počinje pivo/pena (prelaz bež zid → sivo).
2. Najniža vidljiva oznaka iznad nivoa: konobar je potvrdi jednim dodirom (npr. „3L“) ili skener pretpostavi iz broja oznaka.
3. Ispod oznake: po razmaku do susedne oznake, zaokruženo na 0,1 L. Uvek predlog za proveru (realno ±0,2 L).
4. Bez oznaka iznad nivoa ili nivo iznad najviše oznake: nema predloga, konobar upisuje ručno.

## Urađeno (2026-12-25, DEV)
- `utils/spillBucket.js`:
  - **oznake**: tamne široke mrlje u istoj koloni (lokalni prag 15%: gornje oznake su blede, oznaka 6 samo ~20% tamnija od zida; utisnuta cifra cepa mrlju, pa se spaja po redu); iznad oznake mora biti bež zid (mrlja u pivu ne prolazi); razmaci ujednačeni (krajnja oznaka koja odskače se izbacuje);
  - **nivo**: ispod najniže oznake prvi red (3 zaredom) gde R−B trake padne ispod 60% R−B zida (pena je siva/bela, zid bež ~R−B 70);
  - **litri**: oznaka − (nivo − oznaka) / razmak; razmak ispod najniže oznake = poslednji razmak × (poslednji / pretposlednji), 0,7–1 (perspektiva), zaokruženo na 0,1;
  - broj na oznaci se ne čita: pretpostavka je da je gornja vidljiva oznaka 7L, konobar potvrdi ili izabere najnižu oznaku (1L–7L), vrednost se odmah preračuna;
  - uvek predlog (sigurnost 60%).
- Na pravoj slici (obe verzije): oznake 7L–3L, nivo nađen, **2,5 L** (konobar je upisao 2,5).
- Skener: režim **„Prosuto“**; slika sa ucrtanim oznakama (žuto, sa brojem litara) i nivoom (plavo); izbor najniže oznake; vrednost u litrima sa jednom decimalom; šalje se bez piva.
- Backend: vrsta `prosuto` (bez piva i točilice, do 100 L, **jednom dnevno**, 409 za drugo slanje). `sql/040_konobar_readings_prosuto.sql`: `vrsta` sada dozvoljava i `prosuto` (037 je imao CHECK samo vaga/brojac — otkriveno probnim slanjem na DEV-u), `id_piva` NULL samo za prosuto (CHECK), parcijalni jedinstveni indeks po danu. Pokrenuto na DEV-u.
- Admin (modal skenera i „Očitavanja“): red **„Prosuto (kanta)“** na kraju liste, oznaka LITRI, vrednost sa jednom decimalom, ulazi u „Poslato x / y“, izmena radi.
- Testovi: backend 156/156 (prosuto bez piva, jednom dnevno, sa pivom/točilicom/preko 100 L odbijeno). Frontend 212 (`spillBucket.test.js`: prava slika, promena oznake, račun perspektive, prazna slika; fixture `spill-bucket.json` 156 KB; `readingsOverview` red prosuto).
- Ručno na DEV-u: slanje 200, isti dan 409, vidi se u listi; probni red obrisan.

## Druge količine i nivo iznad 6L (2026-12-25)
- Simulacija na pravoj slici (zid ispod zadate visine prefarban bojom pene): ~3,3→3,5; ~4,35→4,3; ~4,5→4,5; ~5,5→5,6; ~5,75→5,8 L, najniža oznaka uvek tačna. Greška do ~0,2 L (najveća kad je nivo tik ispod oznake, a donja potopljena).
- **Nivo iznad 6L** (vlasnik tražio): vidi se samo 7L, pa se razmak procenjuje iz visine oznake (`SPACING_PER_MARK_HEIGHT` = 4,7, izmereno na prvoj slici: razmak 7L→6L / visina oznake 7L). Simulacija 6,1–6,7 L: tačno na 0,1 — ali je odnos izmeren na istoj fotografiji, pa je to provera računa, ne tačnosti; realno verovatno ±0,3 L. Problem „procena iz jedne oznake“ i poruka konobaru da proveri.
- Jedna mrlja bez nivoa ispod nje = nema rezultata (nije dokaz kante). Dve oznake: razmak mora odgovarati veličini gornje oznake i visine slične (≤2×), inače se donja odbacuje (u simulaciji: tanka mrlja na ivici pene).
- Testovi: simulacija viših nivoa i nivoa iznad 6L na fixture-u; frontend 214 prolazi.

## Proba na 9 generisanih slika (2026-12-25)
Vlasnik je testirao na telefonu slike nastale iz prve fotografije (nivo pomeren, vide se i oznake 2L i 1L). Procena „tačne“ vrednosti je na oko, sa slike.
| Slika | Okvirno | Skener |
|---|---|---|
| tik ispod 4L | ~3,8 | 3,8 |
| ispod 2L | ~1,65 | 1,7 |
| između 4L i 3L | ~3,35 | 3,4 |
| između 5L i 4L | ~4,4 | 4,4 |
| tik ispod 2L | ~1,85 | 1,8–1,9 |
| ispod 1L (vide se 7L–1L) | ~0,75 | **0,0** → posle ispravke **0,7** |
| tik ispod 6L (6L delom zaklonjena) | ~5,9 | 5,9 |
| 2L skoro potopljena | ~2,0 | 1,8 + „nivo je daleko ispod oznake“ |
| 2L poluzaklonjena | ~1,95 | 1,9 |
- **Greška (ispravljena):** oznaka 2L ima zasebnu crtu tik ispod, koja je brojana kao posebna oznaka (8 oznaka → najniža „0L“ → 0,0 L). Sada su dve mrlje bliže od 1,5 visine oznake jedna oznaka, i ostaje veća (`dropFragments`). Podrazumevana najniža oznaka nikad nije ispod 1L (inače problem „previše oznaka“).
- Ostalo je u granici ~0,2 L. Generisane slike nisu fizički tačne (razmaci 3L→2L→1L izmišljeni), pa ovo nije zamena za prave fotografije.
- Testovi: `dropFragments` sa brojevima oznaka iz probe; frontend 218 (215 prolazi, 3 todo).

## Čeka
- Još slika kante (vlasnik šalje kasnije): različiti nivoi, svetlo, uglovi, sa tačnom vrednošću. Posebno: kad se ne vidi gornja oznaka 7L (pretpostavka najniže oznake tada nije tačna), nivo iznad 3L, položeno slikana kanta (sada samo uspravno).
- Tara: vidi [041](041-tara-umanjenje.md) (verovatno ne važi za litre, ali proveriti).
