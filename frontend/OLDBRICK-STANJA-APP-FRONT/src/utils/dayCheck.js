// Provera celog dana pri unosu dnevnog stanja (task 016).
//
// Ako se nijedno pivo nije pomerilo od juce, potrosnja se nagomila na sledeci dan i dnevni,
// nedeljni i "dani u nedelji" prikazi lazu (PROD 25.10.: sve isto kao subota, ponedeljak 265 L).
// "Juce" vrednosti vec sadrze dopunu, popis i Pranje, pa se samo porede sa unetim.
// Prazno polje se racuna kao "isto kao juce", jer backend tada prepisuje jucerasnju vrednost.

function toNumber(value) {
  if (value === "" || value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

const r2 = (n) => Math.round(n * 100) / 100;

// true ako je uneto prazno ili jednako jucerasnjem (na 2 decimale)
function same(enteredValue, prevValue) {
  const now = toNumber(enteredValue);
  if (now === null) return true;
  const before = toNumber(prevValue);
  if (before === null) return false;
  return r2(now) === r2(before);
}

function hasAnyEntered(entered) {
  if (!entered) return false;
  if (toNumber(entered.izmereno) !== null || toNumber(entered.stanjeUProgramu) !== null) return true;
  return Object.values(entered.tocilice ?? {}).some((v) => toNumber(v) !== null);
}

/**
 * @param {{ tapCount: number, entered?: object, prev?: object }[]} beers  sva aktivna piva iz forme
 *        entered: { izmereno, stanjeUProgramu, tocilice: { [t]: vrednost } }
 *        prev:    { prevVaga, prevPos, prevTocilice: [{ tocilica, start }] }
 * @returns {boolean} true ako se nijedno pivo nije promenilo od juce
 */
export function isNoChangeDay(beers) {
  let compared = 0;

  for (const { tapCount, entered, prev } of beers) {
    if (!prev) {
      if (hasAnyEntered(entered)) return false; // novo pivo sa unosom = promena
      continue;
    }
    compared++;
    if (!entered) continue;

    if (!same(entered.stanjeUProgramu, prev.prevPos)) return false;

    if (tapCount > 1) {
      for (let t = 1; t <= tapCount; t++) {
        const start = prev.prevTocilice?.find((x) => x.tocilica === t)?.start;
        if (!same(entered.tocilice?.[t], start)) return false;
      }
    } else if (!same(entered.izmereno, prev.prevVaga)) {
      return false;
    }
  }

  return compared > 0;
}

export const NO_CHANGE_TEXT =
  "Nijedno pivo se nije promenilo od juče (ni vaga/brojač ni POS). Ako dan nije unet, potrošnja će se preneti na sledeći dan.\n\nDa li je ovaj dan zaista bez potrošnje?";
