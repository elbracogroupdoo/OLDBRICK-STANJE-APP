// Prenos ocitavanja konobara u formu dnevnog unosa (task 042). Ne upisuje nista: popuni polja
// VAGA/BROJAC (po tocilici) i PROSUTO (kanta), a admin dopise PROGRAM i cuva kao i do sada.
// Vrednost je ispravka admina ako postoji, inace ono sto je konobar poslao.

export function readingValue(r) {
  return r.adminVrednost ?? r.vrednost;
}

// Polje forme je <input type="number">: tacka kao decimalni znak, kafa bez decimala
function toField(kind, v) {
  if (kind === "kafa") return String(Math.round(v));
  if (kind === "prosuto") return String(Math.round(v * 10) / 10);
  return String(Math.round(v * 100) / 100);
}

/**
 * rows: readingsOverview(...).rows
 * @returns {{
 *   beers: { [beerId]: { izmereno?: string, tocilice?: { [tap]: string } } },
 *   prosuto: string | null,
 *   scanned: string[],   // kljucevi "beerId-tap" i "prosuto" popunjeni sa skenera
 *   missing: string[],   // nazivi koji nisu poslati (npr. "Tuborg T2", "Prosuto (kanta)")
 * }}
 */
export function scanToForm(rows) {
  const beers = {};
  const scanned = [];
  const missing = [];
  let prosuto = null;
  for (const row of rows) {
    if (row.extra) continue; // pivo koje vise nije u listi nema polje u formi
    const label = row.tapCount > 1 ? `${row.name} T${row.tap}` : row.name;
    if (!row.reading) {
      missing.push(label);
      continue;
    }
    const v = toField(row.kind, readingValue(row.reading));
    scanned.push(row.key);
    if (row.kind === "prosuto") prosuto = v;
    else if (row.tapCount > 1) {
      const b = (beers[row.beerId] ??= {});
      b.tocilice = { ...(b.tocilice ?? {}), [row.tap]: v };
    } else beers[row.beerId] = { ...(beers[row.beerId] ?? {}), izmereno: v };
  }
  return { beers, prosuto, scanned, missing };
}

/**
 * Skenirane vrednosti preko vec popunjenih: menjaju se samo VAGA/BROJAC, PROGRAM ostaje.
 * Kesa sa vise tocilica: menjaju se samo poslate tocilice.
 */
export function mergeScan(values, beers) {
  const out = { ...values };
  for (const [id, b] of Object.entries(beers)) {
    const prev = out[id] ?? {};
    out[id] = {
      ...prev,
      ...(b.izmereno != null ? { izmereno: b.izmereno } : {}),
      ...(b.tocilice ? { tocilice: { ...(prev.tocilice ?? {}), ...b.tocilice } } : {}),
    };
  }
  return out;
}
