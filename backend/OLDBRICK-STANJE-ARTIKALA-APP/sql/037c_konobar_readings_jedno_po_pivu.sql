-- Task 037: jedno ocitavanje po danu, pivu i tocilici (bez tocilice = tocilica 1). Pivo je obavezno.
-- Servis to vec proverava; indeks cuva i od dva slanja u istom trenutku.
-- Pre pokretanja proveriti da nema duplikata i redova bez piva:
--   SELECT datum, id_piva, COALESCE(tocilica, 1), count(*) FROM konobar_readings GROUP BY 1, 2, 3 HAVING count(*) > 1;
--   SELECT count(*) FROM konobar_readings WHERE id_piva IS NULL;
-- Pokretati na DEV-u; na PROD-u posle 037 i 037b, uz odobrenje vlasnika.
ALTER TABLE konobar_readings ALTER COLUMN id_piva SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_konobar_readings_dan_pivo_tocilica
    ON konobar_readings (datum, id_piva, (COALESCE(tocilica, 1)));
