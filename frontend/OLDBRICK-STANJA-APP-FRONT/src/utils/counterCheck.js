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
