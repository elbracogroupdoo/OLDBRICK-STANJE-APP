-- Task 040: prosuto (kanta, litri) je ocitavanje bez piva, jedno po danu.
-- Posle 037c: id_piva vise nije NOT NULL, ali je obavezan za sve osim prosutog (CHECK).
-- Jedinstveni indeks (datum, id_piva, tocilica) ne vazi za NULL id_piva, pa prosuto ima svoj.
-- Pokretati na DEV-u; na PROD-u posle 037, 037b i 037c, uz odobrenje vlasnika.
-- 037 je dozvolio samo 'vaga' i 'brojac' (konobar_readings_vrsta_check)
ALTER TABLE konobar_readings DROP CONSTRAINT IF EXISTS konobar_readings_vrsta_check;
ALTER TABLE konobar_readings ADD CONSTRAINT konobar_readings_vrsta_check CHECK (vrsta IN ('vaga', 'brojac', 'prosuto'));
ALTER TABLE konobar_readings ALTER COLUMN id_piva DROP NOT NULL;
ALTER TABLE konobar_readings DROP CONSTRAINT IF EXISTS ck_konobar_readings_pivo;
ALTER TABLE konobar_readings ADD CONSTRAINT ck_konobar_readings_pivo
    CHECK ((vrsta = 'prosuto' AND id_piva IS NULL AND tocilica IS NULL) OR (vrsta <> 'prosuto' AND id_piva IS NOT NULL));
CREATE UNIQUE INDEX IF NOT EXISTS ux_konobar_readings_prosuto_dan
    ON konobar_readings (datum) WHERE vrsta = 'prosuto';
