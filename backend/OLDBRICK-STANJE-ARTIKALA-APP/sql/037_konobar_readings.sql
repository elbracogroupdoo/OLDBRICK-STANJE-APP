-- Task 037: ocitavanja konobara iz skenera (vaga / brojac) sa slikom.
-- Pokretati na DEV-u; na PROD-u tek uz deploy i odobrenje vlasnika.
-- Slika (JPEG ~100 KB) se brise posle 14 dana (backend postavlja slika = NULL), vrednost ostaje.
CREATE TABLE IF NOT EXISTS konobar_readings (
    id              bigserial PRIMARY KEY,
    created_at      timestamptz NOT NULL DEFAULT now(),
    user_id         bigint NULL,
    username        text NULL,
    vrsta           text NOT NULL CHECK (vrsta IN ('vaga', 'brojac')),
    id_piva         integer NULL,
    tocilica        integer NULL,
    linija          text NULL,
    uredjaj         text NULL,
    prepoznato      real NULL,
    vrednost        real NOT NULL,
    sigurnost       integer NULL,
    admin_vrednost  real NULL,
    admin_izmenjeno timestamptz NULL,
    admin_username  text NULL,
    slika           bytea NULL
);

CREATE INDEX IF NOT EXISTS ix_konobar_readings_created_at ON konobar_readings (created_at);
