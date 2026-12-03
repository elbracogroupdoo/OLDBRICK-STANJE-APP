// Pomocne funkcije za periode (datumi su ISO stringovi "YYYY-MM-DD", bez vremenskih zona).

const pad = (n) => String(n).padStart(2, "0");

export const toIso = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const fromIso = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const addDays = (iso, n) => {
  const d = fromIso(iso);
  d.setDate(d.getDate() + n);
  return toIso(d);
};

export const daysBetween = (fromIsoStr, toIsoStr) =>
  Math.round((fromIso(toIsoStr) - fromIso(fromIsoStr)) / 86400000) + 1;

const MONTHS_SHORT = [
  "jan", "feb", "mar", "apr", "maj", "jun",
  "jul", "avg", "sep", "okt", "nov", "dec",
];
const MONTHS_LONG = [
  "Januar", "Februar", "Mart", "April", "Maj", "Jun",
  "Jul", "Avgust", "Septembar", "Oktobar", "Novembar", "Decembar",
];
const WEEKDAYS = ["ned", "pon", "uto", "sre", "čet", "pet", "sub"];

// "5. nov"
export const shortDate = (iso) => {
  const d = fromIso(iso);
  return `${d.getDate()}. ${MONTHS_SHORT[d.getMonth()]}`;
};

// "5. nov 2026"
export const longDate = (iso) => {
  const d = fromIso(iso);
  return `${d.getDate()}. ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
};

// Period koji sadrzi dati datum, za izabrani tip
export function calendarPeriod(type, anchorIso) {
  const d = fromIso(anchorIso);

  if (type === "day") return { from: anchorIso, to: anchorIso };

  if (type === "week") {
    const dow = (d.getDay() + 6) % 7; // ponedeljak = 0
    const from = addDays(anchorIso, -dow);
    return { from, to: addDays(from, 6) };
  }

  if (type === "month") {
    const y = d.getFullYear();
    const m = d.getMonth();
    return {
      from: toIso(new Date(y, m, 1)),
      to: toIso(new Date(y, m + 1, 0)),
    };
  }

  const y = d.getFullYear();
  return { from: `${y}-01-01`, to: `${y}-12-31` };
}

// Datum unutar susednog perioda (dir = -1 prethodni, +1 sledeci)
export function shiftAnchor(type, fromIsoStr, dir) {
  const d = fromIso(fromIsoStr);
  if (type === "day") return addDays(fromIsoStr, dir);
  if (type === "week") return addDays(fromIsoStr, 7 * dir);
  if (type === "month") return toIso(new Date(d.getFullYear(), d.getMonth() + dir, 1));
  return toIso(new Date(d.getFullYear() + dir, 0, 1));
}

export function previousPeriod(type, period) {
  return calendarPeriod(type, shiftAnchor(type, period.from, -1));
}

export function periodLabel(type, period) {
  const f = fromIso(period.from);
  const t = fromIso(period.to);

  if (type === "day") {
    return `${WEEKDAYS[f.getDay()]}, ${longDate(period.from)}`;
  }

  if (type === "week") {
    if (f.getFullYear() === t.getFullYear()) {
      return `${shortDate(period.from)} – ${shortDate(period.to)} ${t.getFullYear()}`;
    }
    return `${longDate(period.from)} – ${longDate(period.to)}`;
  }

  if (type === "month") return `${MONTHS_LONG[f.getMonth()]} ${f.getFullYear()}`;

  return String(f.getFullYear());
}

// Labele za popis periode
export function popisLabel(p) {
  return p.popisDatum ? `Popis ${shortDate(p.popisDatum)}` : "Tekući period";
}

export function popisRange(p) {
  const n = p.reportCount;
  return `${shortDate(p.from)} – ${shortDate(p.to)} · ${n} ${n === 1 ? "dan" : "dana"}`;
}

// Broj sa srpskim formatom (1.234,56)
export function fmt(value, digits = 2) {
  if (value === null || value === undefined || Number.isNaN(value)) return "–";
  return new Intl.NumberFormat("sr-RS", {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  }).format(value);
}

export function signed(value, digits = 2) {
  if (value === null || value === undefined) return "–";
  return `${value > 0 ? "+" : ""}${fmt(value, digits)}`;
}

// Boja vrednosti: pozitivno zeleno, negativno crveno, nula zuto (kao u ostatku aplikacije)
export function valueColor(value) {
  if (value > 0) return "text-green-400";
  if (value < 0) return "text-red-400";
  return "text-yellow-400";
}
