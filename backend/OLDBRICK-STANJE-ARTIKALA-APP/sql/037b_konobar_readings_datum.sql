-- Task 037: datum (dan / nalog) za koji konobar salje ocitavanje. Nije isto sto i vreme slanja
-- (created_at): posle ponoci se obicno salje za prethodni dan.
-- Pokretati na DEV-u; na PROD-u posle 037_konobar_readings.sql, uz odobrenje vlasnika.
ALTER TABLE konobar_readings ADD COLUMN IF NOT EXISTS datum date;
UPDATE konobar_readings SET datum = (created_at AT TIME ZONE 'Europe/Belgrade')::date WHERE datum IS NULL;
ALTER TABLE konobar_readings ALTER COLUMN datum SET NOT NULL;
CREATE INDEX IF NOT EXISTS ix_konobar_readings_datum ON konobar_readings (datum);
