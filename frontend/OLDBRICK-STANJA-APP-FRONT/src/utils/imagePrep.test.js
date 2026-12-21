import test from "node:test";
import assert from "node:assert/strict";
import {
  adaptiveInkMask,
  containRect,
  extractDigits,
  guideToVideoRect,
  inkBounds,
  isDarkBackground,
  removeLongLines,
  removeLongVerticalLines,
  removeSpecks,
  scaleMaskBox,
} from "./imagePrep.js";

// Pomocno: prazan mask i crtanje pravougaonika
function blank(w, h) {
  return new Uint8Array(w * h);
}
function rect(mask, w, x, y, rw, rh) {
  for (let yy = y; yy < y + rh; yy++) for (let xx = x; xx < x + rw; xx++) mask[yy * w + xx] = 1;
}
function count(mask) {
  return mask.reduce((s, v) => s + v, 0);
}

test("removeLongLines: brise blago kosu liniju preko cele sirine, cifra ostaje", () => {
  const w = 300, h = 100;
  const m = blank(w, h);
  // linija: pada 1 red na svakih 50 px (kao linija sveske na slici)
  for (let x = 0; x < w; x++) rect(m, w, x, 60 + Math.floor(x / 50), 1, 2);
  rect(m, w, 140, 20, 4, 30); // uspravan potez "cifre" iznad linije
  const out = removeLongLines(m, w, h, 100);
  assert.equal(count(out), 4 * 30);
  assert.deepEqual(inkBounds(out, w, h), { x: 140, y: 20, width: 4, height: 30 });
});

test("removeLongLines: kosi potez (45°) koji dodiruje liniju nije deo linije", () => {
  const w = 300, h = 100;
  const m = blank(w, h);
  rect(m, w, 0, 70, w, 2);
  for (let i = 0; i < 30; i++) rect(m, w, 150 + i, 40 + i, 3, 3); // dijagonala do linije
  const out = removeLongLines(m, w, h, 100);
  // dijagonala je ostala (bar 80% piksela iznad linije)
  let above = 0;
  for (let y = 0; y < 68; y++) for (let x = 0; x < w; x++) above += out[y * w + x];
  assert.ok(above >= 0.8 * count(m.subarray(0, 68 * w)));
});

test("removeLongLines: potez koji prelazi preko linije ostaje ceo", () => {
  const w = 300, h = 100;
  const m = blank(w, h);
  rect(m, w, 0, 50, w, 3);
  rect(m, w, 100, 30, 4, 40); // uspravan potez od 30 do 70, preko linije
  const out = removeLongLines(m, w, h, 100);
  for (let y = 30; y < 70; y++) assert.equal(out[y * w + 101], 1, `red ${y}`);
  assert.equal(out[51 * w + 10], 0); // linija daleko od poteza je obrisana
});

test("removeLongVerticalLines: brise ivicu (uspravnu liniju), broj ostaje", () => {
  const w = 200, h = 120;
  const m = blank(w, h);
  rect(m, w, 5, 0, 2, h);
  rect(m, w, 80, 40, 30, 30);
  const out = removeLongVerticalLines(m, w, h, 70);
  assert.deepEqual(inkBounds(out, w, h), { x: 80, y: 40, width: 30, height: 30 });
});

test("removeSpecks: brise mrlje i (uz dropEdge) ono sto dodiruje ivicu", () => {
  const w = 100, h = 50;
  const m = blank(w, h);
  rect(m, w, 40, 10, 10, 20); // broj
  rect(m, w, 5, 5, 2, 2); // mrlja
  rect(m, w, 0, 30, 15, 10); // senka na ivici
  assert.deepEqual(inkBounds(removeSpecks(m, w, h, 10), w, h), { x: 0, y: 10, width: 50, height: 30 });
  assert.deepEqual(inkBounds(removeSpecks(m, w, h, 10, true), w, h), { x: 40, y: 10, width: 10, height: 20 });
});

test("inkBounds: prazan mask -> null", () => {
  assert.equal(inkBounds(blank(10, 10), 10, 10), null);
});

test("scaleMaskBox: isecak na zadatu visinu, sa rubom", () => {
  const w = 50, h = 50;
  const m = blank(w, h);
  rect(m, w, 10, 10, 20, 10);
  const r = scaleMaskBox(m, w, { x: 10, y: 10, width: 20, height: 10 }, 20, 5);
  assert.equal(r.height, 30);
  assert.equal(r.width, 50);
  assert.equal(count(r.mask), 40 * 20);
  assert.equal(r.mask[0], 0);
});

test("adaptiveInkMask: tamna tinta se nalazi i na neravnomerno osvetljenom papiru", () => {
  const w = 120, h = 40;
  const gray = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) gray[y * w + x] = 150 + Math.round(x * 0.8); // senka levo
  for (let y = 15; y < 25; y++) for (let x = 10; x < 14; x++) gray[y * w + x] = 90; // potez u senci
  for (let y = 15; y < 25; y++) for (let x = 100; x < 104; x++) gray[y * w + x] = 140; // potez na svetlom
  const mask = adaptiveInkMask(gray, w, h, 8, 0.15);
  assert.equal(count(mask), 2 * 40);
});

test("extractDigits: papir sa linijama i ivicom -> samo broj, visine DIGIT_H", () => {
  const w = 400, h = 140;
  const rgba = new Uint8ClampedArray(w * h * 4).fill(220);
  const dark = (x, y, rw, rh) => {
    for (let yy = y; yy < y + rh; yy++)
      for (let xx = x; xx < x + rw; xx++) {
        const p = (yy * w + xx) * 4;
        rgba[p] = rgba[p + 1] = 40;
        rgba[p + 2] = 120; // plava hemijska
      }
  };
  for (let x = 0; x < w; x++) dark(x, 40 + Math.floor(x / 80), 1, 2); // linija sveske
  for (let x = 0; x < w; x++) dark(x, 110 + Math.floor(x / 80), 1, 2);
  dark(20, 0, 2, h); // ivica papira
  dark(180, 55, 4, 40); // "1"
  dark(200, 55, 20, 4); // "7" gore
  dark(216, 55, 4, 40); //      i dole
  const r = extractDigits(rgba, w, h);
  assert.ok(r);
  assert.equal(r.height, 56 + 2 * Math.round(56 * 0.4));
  // sirina odgovara broju (40 px sirok, 40 visok -> ~56 px), ne celom papiru
  assert.ok(r.width < 56 + 2 * 23 + 10, `sirina ${r.width}`);
});

test("containRect: slika kamere u elementu (object-contain) i okviri u procentima na njoj", () => {
  // telefon uspravno: element 400x700, kamera 960x1280 -> 400x533, crne trake gore i dole
  const r = containRect(400, 700, 960, 1280);
  assert.equal(r.left, 0);
  assert.equal(r.width, 400);
  assert.ok(Math.abs(r.height - 533.33) < 0.01);
  assert.ok(Math.abs(r.top - 83.33) < 0.01);
  // okvir "Broj sa vage" (top 58%, visina 24%, sa strane 6%) -> isti deo u pikselima kamere
  const guide = { left: r.left + 0.06 * r.width, top: r.top + 0.58 * r.height, width: 0.88 * r.width, height: 0.24 * r.height };
  const crop = guideToVideoRect({ left: 0, top: 0, width: 400, height: 700 }, guide, 960, 1280);
  assert.deepEqual(crop, { x: 58, y: 742, width: 845, height: 307 });
  // bez dimenzija ne puca
  assert.deepEqual(containRect(400, 700, 0, 0), { left: 0, top: 0, width: 400, height: 700 });
});

test("isDarkBackground: papir nije tamna pozadina, LED displej jeste", () => {
  const paper = new Uint8ClampedArray(100 * 4).fill(170);
  const led = new Uint8ClampedArray(100 * 4).fill(40);
  for (let i = 0; i < 30; i++) led.fill(230, i * 4, i * 4 + 3); // 30% svetlih cifara
  assert.equal(isDarkBackground(paper), false);
  assert.equal(isDarkBackground(led), true);
});

test("extractDigits(invert): svetle cifre na tamnom se nalaze kao tinta", () => {
  const w = 200, h = 100;
  const rgba = new Uint8ClampedArray(w * h * 4).fill(30); // tamna pozadina
  for (let y = 30; y < 70; y++) for (let x = 90; x < 96; x++) rgba.fill(240, (y * w + x) * 4, (y * w + x) * 4 + 3);
  const inv = extractDigits(rgba, w, h, true);
  assert.ok(inv);
  assert.equal(inv.height, 56 + 2 * Math.round(56 * 0.4));
  assert.ok(inv.width < 60, `sirina ${inv.width}`); // samo "1", ne cela pozadina
  // tinta je sama crta: u sredini isecka je pun potez
  assert.equal(inv.mask[Math.floor(inv.height / 2) * inv.width + Math.floor(inv.width / 2)], 1);
});

test("extractDigits: bez tinte -> null", () => {
  const rgba = new Uint8ClampedArray(100 * 50 * 4).fill(230);
  assert.equal(extractDigits(rgba, 100, 50), null);
});
