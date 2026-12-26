// Pregled ocitavanja za dan (task 037): lista aktivnih piva kao u dnevnom unosu (kesa sa vise
// tocilica = red po tocilici) i za svaki red ocitavanje konobara, ako je poslato.
import { sortByArticleOrder } from "./articleOrder.js";

export function isKesa(beer) {
  return (beer.tipMerenja || "").trim().toLowerCase() === "kesa";
}

// Kafa se meri u gramima, bez decimala (task 039)
export function isKafa(beer) {
  return (beer.tipMerenja || "").trim().toLowerCase() === "kafa";
}

export function tapCountOf(beer) {
  return isKesa(beer) ? Math.max(beer.brojTocilica ?? 1, 1) : 1;
}

/**
 * beers: sva piva (getAllArticles), readings: ocitavanja za dan (getReadings).
 * Ocitavanje bez tocilice vazi kao tocilica 1. Ocitavanje za pivo koje vise nije aktivno (ili za
 * tocilicu koje vise nema) ide na kraj kao "extra" red, da se ne izgubi.
 * Na kraju je uvek red "Prosuto (kanta)" (task 040): jedna vrednost za dan, bez piva.
 * kind: "vaga" | "brojac" | "kafa" (grami) | "prosuto" (litri)
 * @returns {{ rows: [{ key, beerId, name, tap, tapCount, kind, reading, extra }], sent, total }}
 */
export function readingsOverview(beers, readings) {
  const byKey = new Map();
  for (const r of readings) if (r.vrsta !== "prosuto") byKey.set(`${r.idPiva}-${r.tocilica ?? 1}`, r);

  const rows = [];
  for (const b of sortByArticleOrder(beers.filter((x) => x.isActive))) {
    const tapCount = tapCountOf(b);
    for (let tap = 1; tap <= tapCount; tap++) {
      const key = `${b.id}-${tap}`;
      rows.push({
        key,
        beerId: b.id,
        name: b.nazivPiva,
        tap,
        tapCount,
        kind: isKesa(b) ? "brojac" : isKafa(b) ? "kafa" : "vaga",
        reading: byKey.get(key) || null,
        extra: false,
      });
      byKey.delete(key);
    }
  }
  rows.push({
    key: "prosuto",
    beerId: null,
    name: "Prosuto (kanta)",
    tap: 1,
    tapCount: 1,
    kind: "prosuto",
    reading: readings.find((r) => r.vrsta === "prosuto") || null,
    extra: false,
  });
  const total = rows.length;
  const sent = rows.filter((r) => r.reading).length;
  for (const [key, r] of byKey) {
    rows.push({
      key,
      beerId: r.idPiva,
      name: r.nazivPiva || "Nepoznato pivo",
      tap: r.tocilica ?? 1,
      tapCount: r.tocilica ? r.tocilica : 1,
      kind: r.vrsta,
      reading: r,
      extra: true,
    });
  }
  return { rows, sent, total };
}
