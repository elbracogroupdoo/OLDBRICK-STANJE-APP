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

// ---------- Unos lici na popis (task 017) ----------
//
// Kad se POS u programu poravna sa vagom (popis), a popis se ne evidentira u aplikaciji, razlika
// se racuna kao potrosnja tog dana (PROD 26.10.: 5 bureta POS = vaga, manjak +53,37 L).
// "Juce" mora biti stanje posle popisa (prevMap to vec jeste): posle svakog popisa bure koje se
// ne toci ostaje POS = vaga, i to nije greska.
// PROD 2026: 26.10. ima 5 takvih bureta, svaki drugi dan najvise 1 (slucajnost).
export const INVENTORY_LIKE_MIN_BEERS = 3;
const EQUAL_TOL = 0.05;
const MIN_LITERS = 1; // prazno bure (0 = 0) nije znak popisa

/**
 * @param {{ naziv: string, tip: string, entered?: object, prev?: object }[]} beers
 * @returns {string[]} nazivi bureta sa POS = vaga (a juce nisu bili jednaki); prazno ispod praga
 */
export function inventoryLikeBeers(beers) {
  const hits = [];
  for (const { naziv, tip, entered, prev } of beers) {
    if ((tip || "").trim().toLowerCase() !== "bure" || !entered || !prev) continue;

    const vaga = toNumber(entered.izmereno);
    const pos = toNumber(entered.stanjeUProgramu);
    const prevVaga = toNumber(prev.prevVaga);
    const prevPos = toNumber(prev.prevPos);
    if (vaga === null || pos === null || prevVaga === null || prevPos === null) continue;
    if (vaga < MIN_LITERS && pos < MIN_LITERS) continue;

    if (Math.abs(vaga - pos) <= EQUAL_TOL && Math.abs(prevVaga - prevPos) > EQUAL_TOL) hits.push(naziv);
  }
  return hits.length >= INVENTORY_LIKE_MIN_BEERS ? hits : [];
}

export function inventoryLikeText(names) {
  return [
    `Kod ovih bureta je PROGRAM isti kao VAGA: ${names.join(", ")}.`,
    "",
    "Da li je danas rađen popis?",
    "",
    "• NIJE → klikni „Nije, sačuvaj“.",
    "• JESTE → klikni „Jeste, ne čuvaj“. U PROGRAM upiši broj koji je kasa pokazivala PRE popisa, sačuvaj, pa klikni dugme „Popis“.",
  ].join("\n");
}

export const NO_CHANGE_TEXT =
  "Nijedno pivo se nije promenilo od juče (ni vaga/brojač ni POS). Ako dan nije unet, potrošnja će se preneti na sledeći dan.\n\nDa li je ovaj dan zaista bez potrošnje?";
