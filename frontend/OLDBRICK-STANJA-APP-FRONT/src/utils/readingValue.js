// Vrednost ocitavanja koju konobar vidi i moze da izmeni (task 037).
// Prikaz je sa zarezom ("6158,30"), a unos prihvata zarez ili tacku i razmake.

/** "6 158,30" / "6158.30" / "11,5" -> broj; prazno ili neispravno -> null */
export function parseReadingValue(text) {
  const s = String(text ?? "").trim().replace(/\s+/g, "");
  if (!s) return null;
  // jedan decimalni znak; tacka ili zarez
  if (!/^\d{1,7}([.,]\d{1,3})?$/.test(s)) return null;
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/** broj -> "6158,30" (dve decimale); null -> "" */
export function formatReadingValue(n) {
  return n == null || !Number.isFinite(n) ? "" : n.toFixed(2).replace(".", ",");
}

/** Da li je konobar promenio vrednost u odnosu na prepoznatu (na dve decimale) */
export function isEdited(recognized, sent) {
  if (sent == null) return false;
  if (recognized == null) return true;
  return Math.round(recognized * 100) !== Math.round(sent * 100);
}

// ---------- Dan (nalog) za koji konobar salje (task 037) ----------

// Smena se zavrsava posle ponoci: do ovog sata se podrazumeva jucerasnji dan
export const NEW_DAY_HOUR = 6;
export const MAX_DAYS_BACK = 14; // isto kao na backendu

function belgradeParts(now) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Belgrade",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) };
}

/** "YYYY-MM-DD" +/- dana */
export function addDays(iso, days) {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Danasnji dan u Beogradu ("YYYY-MM-DD") */
export function todayBelgrade(now = new Date()) {
  return belgradeParts(now).date;
}

/** Podrazumevani dan za slanje: danas, a pre NEW_DAY_HOUR jucerasnji */
export function defaultReadingDate(now = new Date()) {
  const { date, hour } = belgradeParts(now);
  return hour < NEW_DAY_HOUR ? addDays(date, -1) : date;
}

/** Dozvoljen opseg dana za slanje (kao na backendu): [danas - 14, danas] */
export function readingDateRange(now = new Date()) {
  const today = todayBelgrade(now);
  return { min: addDays(today, -MAX_DAYS_BACK), max: today };
}

/** "2026-12-24" -> "sreda, 24.12.2026." */
export function formatDayLabel(iso) {
  if (!iso) return "";
  const d = new Date(iso + "T12:00:00Z");
  const day = d.toLocaleDateString("sr-Latn-RS", { weekday: "long", timeZone: "UTC" });
  const [y, m, dd] = iso.split("-");
  return `${day}, ${dd}.${m}.${y}.`;
}
