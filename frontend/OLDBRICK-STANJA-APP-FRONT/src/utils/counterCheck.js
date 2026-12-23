// Provera brojaca kese pri unosu dnevnog stanja.
//
// Brojac kese stalno raste. Ako je danasnji manji od jucerasnjeg, to je skoro uvek reset ili zamena
// brojaca bez unetog "Pranja" (pocetnog brojaca): program tada racuna negativnu potrosnju
// (npr. 26.08. Tuborg: brojac pao za 2586,80 -> vaga -2548 L, odstupanje +2576 L za taj dan).
// Pranje se vec uracunava u "juce" vrednosti (prevVaga / prevTocilice), pa se posle njega
// upozorenje ne pojavljuje.

const EPS = 0.0001;

function toNumber(value) {
  if (value === "" || value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/**
 * @param {object} p
 * @param {boolean} p.isKesa            pivo se meri brojacem (tip "Kesa")
 * @param {number}  p.tapCount          broj tocilica koje forma prikazuje (1 = jedan brojac)
 * @param {object}  [p.entered]         uneto: { izmereno, tocilice: { [t]: vrednost } }
 * @param {object}  [p.prev]            juce: { prevVaga, prevTocilice: [{ tocilica, start }] }
 * @returns {{ tocilica: number|null, prev: number, entered: number }[]}
 */
export function checkKesaCounter({ isKesa, tapCount, entered, prev }) {
  if (!isKesa || !entered || !prev) return [];

  if (tapCount <= 1) {
    const now = toNumber(entered.izmereno);
    const before = toNumber(prev.prevVaga);
    if (now === null || before === null) return [];
    return now < before - EPS ? [{ tocilica: null, prev: before, entered: now }] : [];
  }

  const warnings = [];
  for (let t = 1; t <= tapCount; t++) {
    const now = toNumber(entered.tocilice?.[t]);
    const before = toNumber(prev.prevTocilice?.find((x) => x.tocilica === t)?.start);
    if (now === null || before === null) continue;
    if (now < before - EPS) warnings.push({ tocilica: t, prev: before, entered: now });
  }
  return warnings;
}

const fmt = (n) => n.toFixed(2);

// Tekst upozorenja, jedan red po brojacu
export function counterWarningLines(warnings) {
  return warnings.map((w) =>
    w.tocilica === null
      ? `brojač (${fmt(w.entered)}) je manji od jučerašnjeg (${fmt(w.prev)})`
      : `točilica ${w.tocilica}: brojač (${fmt(w.entered)}) je manji od jučerašnjeg (${fmt(w.prev)})`,
  );
}

// Kratke linije za prikaz ispod polja (naslov vec kaze da je brojac manji)
export function counterWarningDetails(warnings) {
  return warnings.map(
    (w) =>
      `${w.tocilica === null ? "" : `Točilica ${w.tocilica}: `}uneto ${fmt(w.entered)}, juče ${fmt(w.prev)}`,
  );
}

export const COUNTER_HINT =
  "Ako je brojač resetovan ili zamenjen, prvo unesi „Pranje“ sa početnim brojačem, inače će potrošnja tog dana ispasti negativna.";

// ---------- Brojac skocio, POS nije (task 015) ----------
//
// Kad se linija pere, voda prolazi kroz brojac, a POS se ne menja. Ako "Pranje" nije uneto,
// ta voda ispadne kao manjak (PROD 05.02.: Tuborg brojac +32,37 L, POS prodato 2,80 L).
// "Juce" vrednosti vec sadrze Pranje (prevVaga = brojac posle pranja) i dopunu (prevPos sa dodatom
// kolicinom), pa oba slucaja prolaze bez upozorenja bez posebne provere.
//
// Prag proveren na PROD podacima za 2026: sva 4 dana bez Pranja imaju visak 11,5-30 L i 46-100%
// promene brojaca; obicni dani su ispod 2 L, a jaki dani (npr. +87 L / POS 75 L) ispod 15%.
export const JUMP_MIN_LITERS = 10;
export const JUMP_MIN_SHARE = 0.4;

function enteredCounterDelta({ tapCount, entered, prev }) {
  if (tapCount <= 1) {
    const now = toNumber(entered.izmereno);
    const before = toNumber(prev.prevVaga);
    return now === null || before === null ? null : now - before;
  }

  let delta = 0;
  for (let t = 1; t <= tapCount; t++) {
    const now = toNumber(entered.tocilice?.[t]);
    const before = toNumber(prev.prevTocilice?.find((x) => x.tocilica === t)?.start);
    if (now === null || before === null) return null; // sve tocilice moraju biti unete
    delta += now - before;
  }
  return delta;
}

/**
 * @param {object} p                    isti oblik kao checkKesaCounter, plus
 *                                      entered.stanjeUProgramu i prev.prevPos
 * @returns {{ brojac: number, posProdato: number, visak: number } | null}
 */
export function checkCounterJumpWithoutPos({ isKesa, tapCount, entered, prev }) {
  if (!isKesa || !entered || !prev) return null;

  const posNow = toNumber(entered.stanjeUProgramu);
  const posBefore = toNumber(prev.prevPos);
  if (posNow === null || posBefore === null) return null;

  const brojac = enteredCounterDelta({ tapCount, entered, prev });
  if (brojac === null || brojac <= 0) return null;

  const posProdato = posBefore - posNow;
  const visak = brojac - posProdato;

  if (visak < JUMP_MIN_LITERS || visak < brojac * JUMP_MIN_SHARE) return null;
  return { brojac, posProdato, visak };
}

// ---------- Potrosnja VAGA / BROJAC pri unosu (task 034) ----------
//
// Isto kao u ProsutoService: Bure/Kafa = juce - danas, Kesa = danas - juce (vise tocilica = zbir).
// "Juce" vrednosti vec sadrze dopunu, Pranje i pocetne brojace tocilica.
export function scaleConsumption({ isKesa, tapCount, entered, prev }) {
  if (!entered || !prev) return null;
  if (isKesa) return enteredCounterDelta({ tapCount, entered, prev });

  const now = toNumber(entered.izmereno);
  const before = toNumber(prev.prevVaga);
  return now === null || before === null ? null : before - now;
}

export function counterJumpLine(w) {
  return `brojač +${fmt(w.brojac)} L, a POS prodato ${fmt(w.posProdato)} L (razlika ${fmt(w.visak)} L)`;
}

export const JUMP_HINT =
  "Ako je linija prana, prvo unesi „Pranje“ sa brojačem posle pranja, inače će voda kroz brojač ispasti kao manjak.";
