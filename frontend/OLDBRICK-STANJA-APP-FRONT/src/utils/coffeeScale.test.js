// Pokretanje: npm test
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { Buffer } from "node:buffer";
import { readCoffeeScale, COFFEE_MAX_G } from "./coffeeScale.js";
import { readDisplayDigits, rotate90 } from "./scaleDisplay.js";

// Prava slika vage za kafu (task 039): isecak oko displeja, pola rezolucije, slikano polozeno.
// Vlasnik: tacno je 1605 g.
const fixtures = JSON.parse(fs.readFileSync(new URL("./__fixtures__/coffee-scale.json", import.meta.url)));

function fixtureImage(item) {
  const rgb = Buffer.from(item.rgb, "base64");
  const rgba = new Uint8Array(item.width * item.height * 4);
  for (let i = 0; i < item.width * item.height; i++) {
    rgba.set(rgb.subarray(i * 3, i * 3 + 3), i * 4);
    rgba[i * 4 + 3] = 255;
  }
  return rgba;
}

for (const item of fixtures) {
  test(`prava slika ${item.name}: ${item.value} g, sigurno`, () => {
    const r = readCoffeeScale(fixtureImage(item), item.width, item.height);
    assert.ok(r, "nista nije procitano");
    assert.equal(r.value, item.value, JSON.stringify(r.views));
    assert.ok(r.confidence >= 0.9, `sigurnost ${r.confidence}`);
    assert.deepEqual(r.problems, []);
  });

  test(`${item.name}: isto i kad je slika okrenuta (uspravno, naopako)`, () => {
    const rgba = fixtureImage(item);
    const upright = rotate90(rgba, item.width, item.height, -1); // displej uspravan
    assert.equal(readCoffeeScale(upright, item.height, item.width).value, item.value);
    assert.equal(readCoffeeScale(rotate90(rgba, item.width, item.height, 1), item.height, item.width).value, item.value);
  });
}

test("prazna slika (samo celik): nema citanja ili je nesigurno", () => {
  const w = 120, h = 200;
  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) rgba.set([120, 112, 104, 255], i * 4);
  const r = readCoffeeScale(rgba, w, h);
  assert.ok(!r || r.confidence < 0.9);
});

test("ceo broj: bez decimalne tacke (zelena vaga bi od 1605 napravila 16.05)", () => {
  // sinteticke cifre 1 i 7 na maski: "17"
  const w = 60, h = 40;
  const mask = new Uint8Array(w * h);
  const fill = (x0, y0, x1, y1) => {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) mask[y * w + x] = 1;
  };
  // "1": desni segmenti b i c u celiji 6..26
  fill(21, 4, 25, 36);
  // "7": a + b + c u celiji 30..50
  fill(32, 4, 50, 8);
  fill(46, 4, 50, 36);
  const asInt = readDisplayDigits(mask, w, h, mask, { integer: true, pitchRatio: [0.3, 1] });
  assert.equal(asInt.text, "17");
  assert.equal(asInt.decimalFound, false);
  assert.ok(!asInt.problems.includes("tacka"));
  assert.equal(COFFEE_MAX_G, 5000);
});
