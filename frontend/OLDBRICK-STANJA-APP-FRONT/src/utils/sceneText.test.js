import test from "node:test";
import assert from "node:assert/strict";
import { analyzeScene, findTextBlocks, numberScore, sceneCandidates } from "./sceneText.js";

function blank(w, h) {
  return new Uint8Array(w * h);
}
function rect(mask, w, x, y, rw, rh) {
  for (let yy = y; yy < y + rh; yy++) for (let xx = x; xx < x + rw; xx++) mask[yy * w + xx] = 1;
}
// "rec" od n slova visine h, sirine 0.6h, razmak 0.2h
function word(mask, w, x, y, n, h) {
  for (let i = 0; i < n; i++) rect(mask, w, x + Math.round(i * 0.8 * h), y, Math.round(0.6 * h), h);
  return x + Math.round(n * 0.8 * h);
}

test("findTextBlocks: dve reci u istom redu su jedan natpis, broj daleko je drugi", () => {
  const w = 900, h = 700;
  const m = blank(w, h);
  const end = word(m, w, 50, 100, 8, 40); // "Paulaner"
  word(m, w, end + 70, 100, 7, 40); // "psenica" (razmak izmedju reci ~1.75 visine slova)
  word(m, w, 300, 500, 4, 60); // broj sa vage, dole
  const blocks = findTextBlocks(m, w, h);
  assert.equal(blocks.length, 2);
  const name = blocks.find((b) => b.y < 300);
  assert.equal(name.parts, 15);
  assert.equal(blocks.find((b) => b.y > 300).parts, 4);
});

test("findTextBlocks: zarez koji visi ispod reda ostaje u broju; sitni tragovi otpadaju", () => {
  const w = 600, h = 400;
  const m = blank(w, h);
  word(m, w, 100, 100, 3, 50);
  rect(m, w, 222, 140, 6, 20); // zarez
  word(m, w, 240, 100, 2, 50);
  rect(m, w, 500, 300, 3, 3); // trag
  const blocks = findTextBlocks(m, w, h);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].parts, 6);
});

test("sceneCandidates: tamni natpis na svetlom i svetli broj na tamnom displeju", () => {
  const w = 800, h = 600;
  const rgba = new Uint8ClampedArray(w * h * 4).fill(200); // svetla scena
  const paint = (x, y, rw, rh, v) => {
    for (let yy = y; yy < y + rh; yy++) rgba.fill(v, (yy * w + x) * 4, (yy * w + x + rw) * 4);
  };
  for (let i = 0; i < 5; i++) paint(100 + i * 36, 100, 4, 40, 40); // tamna slova
  paint(400, 350, 300, 140, 25); // tamni displej
  for (let i = 0; i < 4; i++) paint(440 + i * 60, 390, 8, 60, 235); // svetle cifre
  const c = sceneCandidates(rgba, w, h);
  const normal = c.filter((x) => !x.inverted);
  const inv = c.filter((x) => x.inverted);
  assert.ok(normal.some((x) => x.block.y < 200), "natpis na papiru");
  assert.ok(inv.some((x) => x.block.x >= 400 && x.block.y >= 350), "cifre na displeju");
  assert.ok(inv.every((x) => x.block.x >= 400), "obrnute boje samo na tamnoj podlozi");
});

test("numberScore: prosek sigurnosti cifara, jedna cifra vredi pola", () => {
  const d = (prob) => ({ digit: 1, prob });
  assert.equal(numberScore({ digits: [] }), 0);
  assert.equal(numberScore({ digits: [d(0.9), d(0.7), { digit: ",", prob: 1, sep: true }] }), 0.8);
  assert.equal(numberScore({ digits: [d(1)] }), 0.5);
});

test("analyzeScene: natpis koji slucajno lici na cifre ne 'pojede' broj; bira se najbolji par", async () => {
  const block = (x, y) => ({ x, y, width: 100, height: 30 });
  const candidates = [
    { block: block(0, 0), inverted: false, clean: "naziv" }, // papiric; kao cifre 0.85
    { block: block(0, 200), inverted: false, clean: "broj" }, // broj sa vage; kao cifre 0.8
    { block: block(0, 400), inverted: false, clean: "smece" },
  ];
  const digitsFor = { naziv: 0.85, broj: 0.8, smece: 0.3 };
  const r = await analyzeScene(candidates, {
    readNumber: (c) => ({ text: c, digits: [{ prob: digitsFor[c] }, { prob: digitsFor[c] }] }),
    readName: async (c) => [c],
    matchName: (texts) => ({
      best: null,
      candidates: [{ beer: { nazivPiva: "X" }, score: texts[0] === "naziv" ? 0.8 : 0.2 }],
    }),
  });
  assert.equal(r.number.clean, "broj");
  assert.equal(r.name.clean, "naziv");
});

test("analyzeScene: bez broja na slici -> samo naziv", async () => {
  const r = await analyzeScene([{ block: { x: 0, y: 0, width: 50, height: 20 }, inverted: false, clean: "n" }], {
    readNumber: () => ({ digits: [{ prob: 0.2 }] }),
    readName: async () => ["Kozel"],
    matchName: () => ({ best: null, candidates: [{ beer: {}, score: 0.7 }] }),
  });
  assert.equal(r.number, null);
  assert.equal(r.name.clean, "n");
});
