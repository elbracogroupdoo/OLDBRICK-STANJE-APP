// Napredak kruzica na kalendaru dok se kreira nalog (0-100, od 12h u smeru kazaljke).
// Pravo trajanje zahteva se ne zna, pa kruzic dok ceka ide ka 90% (sve sporije),
// a kad stigne odgovor dopuni se do 100%. Uvek traje bar MIN_MS da bi se video.

export const RING_MIN_MS = 700;
export const RING_FINISH_MS = 300;
export const RING_CAP = 90;
const TAU = 500;

function waiting(t) {
  return RING_CAP * (1 - Math.exp(-Math.max(0, t) / TAU));
}

/**
 * @param {number} elapsedMs vreme od klika
 * @param {number|null} doneAtMs kada je stigao odgovor (od klika), null dok se ceka
 * @returns {{ progress: number, finished: boolean }}
 */
export function ringProgress(elapsedMs, doneAtMs) {
  if (doneAtMs == null) {
    return { progress: waiting(elapsedMs), finished: false };
  }

  const finishStart = Math.max(doneAtMs, RING_MIN_MS);
  if (elapsedMs < finishStart) {
    return { progress: waiting(elapsedMs), finished: false };
  }

  const from = waiting(finishStart);
  const k = Math.min(1, (elapsedMs - finishStart) / RING_FINISH_MS);
  return { progress: from + (100 - from) * k, finished: k >= 1 };
}

// ---------- Krug pri cuvanju dnevnog stanja (task 027) ----------
// Upis stanja traje (vise poziva zaredom), pa krug ide sporije i ravnomerno: dok se ceka
// raste linearno do SAVE_LINEAR_CAP za SAVE_EXPECTED_MS, a ako server kasni nastavlja da puzi
// ka 99 (nikad ne stane). Kad stigne odgovor, ravnomerno se dopuni do 100 za najmanje
// SAVE_FINISH_MS, a ceo krug traje bar SAVE_MIN_MS.

export const SAVE_EXPECTED_MS = 3000;
export const SAVE_LINEAR_CAP = 85;
export const SAVE_MIN_MS = 1800;
export const SAVE_FINISH_MS = 500;
const SAVE_CREEP_TAU = 5000;

function saveWaiting(t) {
  const x = Math.max(0, t);
  if (x <= SAVE_EXPECTED_MS) return (SAVE_LINEAR_CAP * x) / SAVE_EXPECTED_MS;
  const extra = 99 - SAVE_LINEAR_CAP;
  return SAVE_LINEAR_CAP + extra * (1 - Math.exp(-(x - SAVE_EXPECTED_MS) / SAVE_CREEP_TAU));
}

/**
 * @param {number} elapsedMs vreme od pocetka cuvanja
 * @param {number|null} doneAtMs kada je cuvanje uspelo (od pocetka), null dok traje
 * @returns {{ progress: number, finished: boolean }}
 */
export function saveRingProgress(elapsedMs, doneAtMs) {
  if (doneAtMs == null) {
    return { progress: saveWaiting(elapsedMs), finished: false };
  }

  const from = saveWaiting(doneAtMs);
  const end = Math.max(doneAtMs + SAVE_FINISH_MS, SAVE_MIN_MS);
  if (elapsedMs < doneAtMs) {
    return { progress: saveWaiting(elapsedMs), finished: false };
  }
  const k = Math.min(1, (elapsedMs - doneAtMs) / (end - doneAtMs));
  return { progress: from + (100 - from) * k, finished: k >= 1 };
}
