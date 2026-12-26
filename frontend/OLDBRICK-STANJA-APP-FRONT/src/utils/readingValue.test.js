// Pokretanje: npm test
import test from "node:test";
import assert from "node:assert/strict";
import {
  parseReadingValue,
  formatReadingValue,
  isEdited,
  defaultReadingDate,
  readingDateRange,
  addDays,
  todayBelgrade,
  formatDayLabel,
} from "./readingValue.js";

test("unos vrednosti: zarez ili tacka, razmaci", () => {
  assert.equal(parseReadingValue("6158,30"), 6158.3);
  assert.equal(parseReadingValue("6158.30"), 6158.3);
  assert.equal(parseReadingValue(" 6 158,30 "), 6158.3);
  assert.equal(parseReadingValue("11"), 11);
  assert.equal(parseReadingValue("465,04"), 465.04);
});

test("neispravan unos nije vrednost", () => {
  for (const v of ["", "  ", "abc", "1,2,3", "-5", "1.2.3", "12,", ",5", null, undefined]) {
    assert.equal(parseReadingValue(v), null, `"${v}"`);
  }
});

test("prikaz sa zarezom i dve decimale", () => {
  assert.equal(formatReadingValue(6158.3), "6158,30");
  assert.equal(formatReadingValue(0), "0,00");
  assert.equal(formatReadingValue(null), "");
});

test("izmenjeno = drugacije od prepoznatog na dve decimale", () => {
  assert.equal(isEdited(6168.3, 6158.3), true);
  assert.equal(isEdited(6158.3, 6158.30000001), false);
  assert.equal(isEdited(null, 12), true); // nista nije prepoznato, konobar uneo
  assert.equal(isEdited(12, null), false);
});

test("podrazumevani dan: danas, a posle ponoci (pre 6h) juce, po beogradskom vremenu", () => {
  assert.equal(defaultReadingDate(new Date("2026-12-24T09:00:00Z")), "2026-12-24"); // 10:00
  assert.equal(defaultReadingDate(new Date("2026-12-24T23:30:00Z")), "2026-12-24"); // 00:30 25.12. -> juce
  assert.equal(defaultReadingDate(new Date("2026-12-25T04:59:00Z")), "2026-12-24"); // 05:59
  assert.equal(defaultReadingDate(new Date("2026-12-25T05:00:00Z")), "2026-12-25"); // 06:00
  assert.equal(todayBelgrade(new Date("2026-12-24T23:30:00Z")), "2026-12-25");
});

test("opseg dana za slanje: 14 dana unazad do danas; pomeranje dana preko meseca", () => {
  assert.deepEqual(readingDateRange(new Date("2026-12-24T09:00:00Z")), { min: "2026-12-10", max: "2026-12-24" });
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
});

test("naziv dana za prikaz", () => {
  assert.match(formatDayLabel("2026-12-24"), /24\.12\.2026\.$/);
  assert.equal(formatDayLabel(""), "");
});
