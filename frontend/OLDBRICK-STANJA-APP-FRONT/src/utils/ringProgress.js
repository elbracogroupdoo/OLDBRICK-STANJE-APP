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
