// Pokretanje: npm test
import test from "node:test";
import assert from "node:assert/strict";
import {
  findOled,
  oledImage,
  parseCounterText,
  parseSerial,
  counterReading,
  betterCounterRead,
  COUNTER_LINES,
} from "./counterDisplay.js";

const BEERS = [{ id: 29, nazivPiva: "Haineken" }, { id: 33, nazivPiva: "Tuborg" }];

// Tesseract na pravoj slici brojaca (task 036, prag 229): tacno je L1 = 6158.30, procitano 6168.30
const REAL_OLED_TEXT = "L1: 6168.30 L5: 0.00\nL2: 602.17 LB: 0.00\nL3: 0.00 L7: 0.00\nL4: 0.00 L8: 0.00\nBR: 865826043530122\n";
const REAL_LABEL_TEXT = "| | 1 10 1] IHRE LLL\nSN: CM71101717\n";

test("OLED tekst -> linije po polozaju (L1-L4 levo, L5-L8 desno), BR se preskace", () => {
  const { lines } = parseCounterText(REAL_OLED_TEXT);
  assert.deepEqual(lines, { L1: 6168.3, L5: 0, L2: 602.17, L6: 0, L3: 0, L7: 0, L4: 0, L8: 0 });
});

test("pogresno procitane oznake (Li, 12, LS) ne smetaju, decimalni zarez radi", () => {
  const { lines } = parseCounterText("Li: 6158,30 LS: 0.00\n12: 692,17 LB: 0.00\n");
  assert.equal(lines.L1, 6158.3);
  assert.equal(lines.L2, 692.17);
  assert.equal(lines.L5, 0);
});

test("red bez vrednosti (smece) se preskace, a red BR nije linija", () => {
  const { lines } = parseCounterText("~ ~ |\nL1: 12.50\nBR: 866826043530122");
  assert.deepEqual(lines, { L1: 12.5 });
  assert.deepEqual(parseCounterText("").lines, {});
});

test("serijski broj sa nalepnice", () => {
  assert.equal(parseSerial(REAL_LABEL_TEXT), "CM71101717");
  assert.equal(parseSerial("SN: CM 71101717"), "CM71101717");
  assert.equal(parseSerial("SN: CM7110I7I7"), "CM71101717"); // I umesto 1
  assert.equal(parseSerial("nista"), null);
});

test("uredjaj + linija -> pivo: CM71101717 / L1 = Haineken", () => {
  assert.deepEqual(COUNTER_LINES.CM71101717.L1, { beer: "Haineken", tap: 1 });
  const r = counterReading("CM71101717", parseCounterText(REAL_OLED_TEXT).lines, BEERS);
  assert.equal(r.readings.length, 1);
  assert.equal(r.readings[0].beer.nazivPiva, "Haineken");
  assert.equal(r.readings[0].line, "L1");
  assert.equal(r.readings[0].value, 6168.3);
  assert.equal(counterReading("CM00000000", { L1: 1 }, BEERS), null); // nepoznat uredjaj
  assert.equal(counterReading("CM71101717", {}, BEERS).readings[0].value, null); // L1 nije procitana
});

test("Tuborg: CM31102390, L1 = tocilica 1, L3 = tocilica 2", () => {
  assert.equal(parseSerial("CTR CE\nsn: CM31102390\nTe ——\n"), "CM31102390"); // procitano sa slike
  const lines = parseCounterText(
    "L1: 3082.39 L5: 0.00\nL2: 4765.82 L6: 0.00\nL3: 465.04 L7: 0.00\nL4: 0.00 L8: 0.00\nBR: 860037057390305\nPR: 0.85",
  ).lines;
  assert.equal(lines.L4, 0); // PR posle BR ne pomera linije
  const r = counterReading("CM31102390", lines, BEERS);
  assert.deepEqual(
    r.readings.map((x) => [x.line, x.beer && x.beer.nazivPiva, x.tap, x.value]),
    [["L1", "Tuborg", 1, 3082.39], ["L3", "Tuborg", 2, 465.04]],
  );
});

test("od dva citanja OLED-a bira se ono sa vise linija, pa sa vecom sigurnoscu", () => {
  const few = { lines: { L1: 1 }, confidence: 90 };
  const many = { lines: { L1: 1, L2: 2 }, confidence: 40 };
  assert.equal(betterCounterRead(few, many), many);
  assert.equal(betterCounterRead(many, { lines: { L1: 1, L2: 2 }, confidence: 60 }).confidence, 60);
  assert.equal(betterCounterRead(null, few), few);
});

// ---------- Sinteticka slika uredjaja ----------

function image(w, h, color) {
  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) rgba.set([...color, 255], i * 4);
  return { rgba, w, h };
}
function rect(img, x0, y0, x1, y1, color) {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) img.rgba.set(color, (y * img.w + x) * 4);
}
// "znak": svetao okvir (pravi znak nije pun pravougaonik)
function char(img, x, y, cw, chh) {
  rect(img, x, y, x + cw, y + chh, [235, 240, 255]);
  rect(img, x + 3, y + 3, x + cw - 3, y + chh - 3, [15, 15, 18]);
}

test("OLED se nadje: 5 redova sitnih svetlih znakova; nalepnica i krupan natpis ne smetaju", () => {
  const img = image(900, 1200, [15, 15, 18]);
  rect(img, 150, 200, 750, 520, [215, 215, 210]); // nalepnica (velika svetla povrsina)
  for (let r = 0; r < 5; r++) for (let c = 0; c < 14; c++) char(img, 330 + c * 18, 600 + r * 26, 12, 18); // OLED
  for (let c = 0; c < 8; c++) char(img, 200 + c * 70, 950, 50, 60); // "COOLER MANAGEMENT"
  const oled = findOled(img.rgba, img.w, img.h);
  assert.ok(oled, "OLED nije nadjen");
  assert.equal(oled.rows, 5);
  assert.ok(Math.abs(oled.x - 330) <= 4 && Math.abs(oled.y - 600) <= 4, JSON.stringify(oled));
  const crop = oledImage(img.rgba, img.w, img.h, oled);
  assert.equal(crop.height, 330);
  // znakovi su crni na belom
  let dark = 0;
  for (let i = 0; i < crop.width * crop.height; i++) if (crop.data[i * 4] === 0) dark++;
  assert.ok(dark > 0 && dark < crop.width * crop.height * 0.6);
});

test("bez OLED-a nema rezultata", () => {
  const img = image(600, 800, [15, 15, 18]);
  rect(img, 100, 100, 500, 300, [215, 215, 210]);
  assert.equal(findOled(img.rgba, img.w, img.h), null);
});
