// Pokretanje: npm test
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { Buffer } from "node:buffer";
import { readSpill, spillLiters, spacingBelow, dropFragments, TOP_MARK, ONE_MARK_PROBLEM } from "./spillBucket.js";

// Prava slika kante (task 040): isecak kolone oznaka i nivoa, trecina rezolucije.
// Konobar je upisao 2,5 L; pivo je ispod oznake 3L, vide se oznake 7L..3L.
const fixtures = JSON.parse(fs.readFileSync(new URL("./__fixtures__/spill-bucket.json", import.meta.url)));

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
  test(`prava slika ${item.name}: oznake, nivo i ${item.value} L`, () => {
    const r = readSpill(fixtureImage(item), item.width, item.height);
    assert.ok(r, "nista nije pronadjeno");
    assert.equal(r.marks.length, TOP_MARK - item.lowestLabel + 1, "sve oznake od 7L do najnize");
    assert.ok(r.surfaceY > r.marks[r.marks.length - 1].cy, "nivo je ispod najnize oznake");
    assert.equal(r.lowestLabel, item.lowestLabel);
    assert.equal(r.value, item.value);
    assert.ok(r.confidence <= 0.6, "uvek za proveru");
  });

  test(`${item.name}: konobar menja najnizu oznaku -> vrednost se pomera za ceo litar`, () => {
    const r = readSpill(fixtureImage(item), item.width, item.height, { lowestLabel: 4 });
    assert.equal(r.value, item.value + 1);
  });
}

// Visi nivo: zid ispod reda `fromY` se prefarba bojom pene (siva/bela, sa malo suma)
function raiseLevel(rgba, w, h, fromY) {
  const out = new Uint8Array(rgba);
  let seed = 7;
  for (let y = fromY; y < h; y++) {
    for (let x = 0; x < w; x++) {
      seed = (seed * 16807) % 2147483647;
      const n = (seed / 2147483647 - 0.5) * 30;
      const f = y - fromY < 4 ? 1 : 0.75;
      out.set([Math.min(255, (200 + n) * f), Math.min(255, (196 + n) * f), Math.min(255, (188 + n) * f)], (y * w + x) * 4);
    }
  }
  return out;
}

test("visi nivo (simulacija na pravoj slici): oznake ispod piva nestanu, najniza vidljiva i litri prate nivo", () => {
  const item = fixtures[0];
  // u isecku: oznake 7L..3L na y ~23, 70, 112, 155, 188 (razmaci ~47, 42, 43, 33)
  const cases = [
    [170, 4, 3.6], // izmedju 4L i 3L (3L potopljena)
    [140, 5, 4.3], // izmedju 5L i 4L
    [100, 6, 5.3], // izmedju 6L i 5L
    [80, 6, 5.8],
  ];
  for (const [y, label, liters] of cases) {
    const r = readSpill(raiseLevel(fixtureImage(item), item.width, item.height, y), item.width, item.height);
    assert.equal(r.lowestLabel, label, `nivo y=${y}`);
    assert.ok(Math.abs(r.value - liters) <= 0.2, `nivo y=${y}: ${r.value} L, ocekivano ~${liters}`);
    assert.deepEqual(r.problems, []);
  }
});

test("nivo iznad 6L: vidi se samo 7L, razmak iz visine oznake, oznaceno kao procena", () => {
  const item = fixtures[0];
  const r = readSpill(raiseLevel(fixtureImage(item), item.width, item.height, 50), item.width, item.height);
  assert.equal(r.marks.length, 1);
  assert.equal(r.lowestLabel, 7);
  assert.ok(Math.abs(r.value - 6.4) <= 0.2, `${r.value} L`);
  assert.deepEqual(r.problems, [ONE_MARK_PROBLEM]);
  // jedna oznaka: razmak = visina * 4.7
  assert.equal(spacingBelow([{ cy: 0, height: 30 }]), 141);
});

test("racun: razmak ispod najnize oznake se smanjuje kao razmaci ka dnu (perspektiva)", () => {
  // centri oznaka 7..3 kao na slici 1: razmaci 270, 260, 200
  const marks = [120, 390, 650, 850].map((cy) => ({ cy }));
  const below = spacingBelow(marks); // 200 * (200/260)
  assert.ok(Math.abs(below - 153.8) < 0.5, String(below));
  // nivo 80 px ispod oznake 3L -> 3 - 80/153.8 = 2.48 -> 2.5
  assert.equal(spillLiters(3, marks, 930), 2.5);
  // dve oznake: razmak kakav jeste
  assert.equal(spacingBelow([{ cy: 0 }, { cy: 100 }]), 100);
  // ispod nule ne ide
  assert.equal(spillLiters(1, [{ cy: 0 }, { cy: 100 }], 400), 0);
});

test("zasebna crta tik ispod oznake je deo te oznake (proba: 2L sa crtom -> 8 oznaka, 0 L)", () => {
  // oznake 7L..1L iz probe (x, y, sirina, visina, sredina); crta ispod 2L: [292, 1182, 74, 18]
  const raw = [[302, 80, 168, 52], [290, 322, 264, 70], [308, 552, 244, 68], [316, 792, 230, 52], [346, 972, 198, 38], [352, 1146, 196, 42], [292, 1182, 74, 18], [358, 1318, 196, 48]];
  const marks = raw.map(([x, y, width, height]) => ({ x, y, width, height, cy: y + height / 2 }));
  const kept = dropFragments(marks);
  assert.equal(kept.length, 7);
  assert.equal(kept[5].width, 196, "ostaje veca mrlja (oznaka 2L)");
  assert.equal(TOP_MARK - (kept.length - 1), 1, "najniza oznaka je 1L");
  // prave oznake (~4-5 visina razmaka) se ne spajaju
  assert.equal(dropFragments(marks.filter((m) => m.width !== 74)).length, 7);
});

test("bez kante (jednolicna slika): nema rezultata", () => {
  const w = 120, h = 200;
  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) rgba.set([226, 190, 156, 255], i * 4);
  assert.equal(readSpill(rgba, w, h), null);
});
