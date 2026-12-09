// Pokretanje: npm test  (ugradjeni Node test runner, bez dodatnih paketa)
import test from "node:test";
import assert from "node:assert/strict";
import { isNoChangeDay, inventoryLikeBeers, inventoryLikeText } from "./dayCheck.js";

const bure = (entered, prev) => ({ tapCount: 1, entered, prev });

test("sve isto kao juce (slucaj 25.10.) -> dan bez promene", () => {
  assert.equal(
    isNoChangeDay([
      bure({ izmereno: "45.2", stanjeUProgramu: "40.1" }, { prevVaga: 45.2, prevPos: 40.1 }),
      bure({ izmereno: "5871.61", stanjeUProgramu: "44.3" }, { prevVaga: 5871.61, prevPos: 44.3 }),
    ]),
    true,
  );
});

test("jedno pivo razlicito -> nije dan bez promene", () => {
  assert.equal(
    isNoChangeDay([
      bure({ izmereno: "45.2", stanjeUProgramu: "40.1" }, { prevVaga: 45.2, prevPos: 40.1 }),
      bure({ izmereno: "44", stanjeUProgramu: "40.1" }, { prevVaga: 45.2, prevPos: 40.1 }),
    ]),
    false,
  );
  assert.equal(
    isNoChangeDay([bure({ izmereno: "45.2", stanjeUProgramu: "39" }, { prevVaga: 45.2, prevPos: 40.1 })]),
    false,
  );
});

test("prazno polje znaci isto kao juce (backend prepisuje jucerasnju vrednost)", () => {
  assert.equal(
    isNoChangeDay([
      bure({ izmereno: "", stanjeUProgramu: "" }, { prevVaga: 45.2, prevPos: 40.1 }),
      bure(undefined, { prevVaga: 10, prevPos: 10 }),
      bure({ izmereno: "10" }, { prevVaga: 10, prevPos: 10 }),
    ]),
    true,
  );
});

test("poredjenje na 2 decimale (float iz baze)", () => {
  assert.equal(
    isNoChangeDay([bure({ izmereno: "45.2", stanjeUProgramu: "40.1" }, { prevVaga: 45.200001, prevPos: 40.0999 })]),
    true,
  );
  assert.equal(
    isNoChangeDay([bure({ izmereno: "45.21", stanjeUProgramu: "40.1" }, { prevVaga: 45.2, prevPos: 40.1 })]),
    false,
  );
});

test("dopuna: juce POS/vaga vec sadrze dopunu, pa unos jednak tome je bez promene (13.11.)", () => {
  // juce vaga 20 + dopuna 90 = 110 (snapshot), danas 110; POS isto
  assert.equal(isNoChangeDay([bure({ izmereno: "110", stanjeUProgramu: "110" }, { prevVaga: 110, prevPos: 110 })]), true);
});

test("vise tocilica: sve tocilice iste -> bez promene; jedna razlicita -> promena", () => {
  const prev = { prevVaga: 1200, prevPos: 80, prevTocilice: [{ tocilica: 1, start: 1000 }, { tocilica: 2, start: 200 }] };
  assert.equal(
    isNoChangeDay([{ tapCount: 2, entered: { tocilice: { 1: "1000", 2: "200" }, stanjeUProgramu: "80" }, prev }]),
    true,
  );
  assert.equal(
    isNoChangeDay([{ tapCount: 2, entered: { tocilice: { 1: "1000", 2: "205" }, stanjeUProgramu: "80" }, prev }]),
    false,
  );
  assert.equal(isNoChangeDay([{ tapCount: 2, entered: { tocilice: { 1: "", 2: "" } }, prev }]), true);
});

test("novo pivo bez jucerasnjih vrednosti: uneto = promena, prazno = preskace se", () => {
  const ok = bure({ izmereno: "5", stanjeUProgramu: "5" }, { prevVaga: 5, prevPos: 5 });
  assert.equal(isNoChangeDay([ok, bure({ izmereno: "50", stanjeUProgramu: "50" }, undefined)]), false);
  assert.equal(isNoChangeDay([ok, bure({ izmereno: "", stanjeUProgramu: "" }, undefined)]), true);
});

// ---------- Task 017: unos lici na popis ----------

const b = (naziv, vaga, pos, prevVaga, prevPos, tip = "Bure") => ({
  naziv,
  tip,
  entered: { izmereno: String(vaga), stanjeUProgramu: String(pos) },
  prev: { prevVaga, prevPos },
});

// 26.10.: 5 bureta poravnato (Stara cigla svetla 85,00/104,45 -> 24,05/24,05 ...)
const dan2610 = [
  b("Stara cigla svetla", 24.05, 24.05, 85.0, 104.45),
  b("Paulaner svetli", 76.95, 76.95, 120.7, 128.95),
  b("Paulaner psenica", 40, 40, 50, 52.3),
  b("Kozel tamno", 30.1, 30.1, 41, 43),
  b("Stara cigla IPA", 18, 18.02, 25, 27.5),
  b("Nektar", 60, 61.5, 70, 71),
  b("Haineken", 5900, 30, 5880, 40, "Kesa"),
];

test("26.10.: 5 bureta POS = vaga, a juce nisu -> upozorenje sa nazivima", () => {
  assert.deepEqual(inventoryLikeBeers(dan2610), [
    "Stara cigla svetla",
    "Paulaner svetli",
    "Paulaner psenica",
    "Kozel tamno",
    "Stara cigla IPA",
  ]);
});

test("jedno ili dva bureta POS = vaga (slucajnost) -> bez upozorenja", () => {
  assert.deepEqual(inventoryLikeBeers(dan2610.slice(0, 2)), []);
  assert.deepEqual(inventoryLikeBeers([dan2610[0], dan2610[5]]), []);
});

test("dan posle popisa: juce vec POS = vaga (snapshot popisa), pa nije novo -> bez upozorenja", () => {
  const posle = [b("A", 50, 50, 50, 50), b("B", 40, 40, 40, 40), b("C", 30, 30, 30, 30), b("D", 20, 20, 20, 20)];
  assert.deepEqual(inventoryLikeBeers(posle), []);
});

test("prazna bureta (0 = 0) i kese se ne broje", () => {
  const beers = [
    b("A", 0, 0, 5, 7),
    b("B", 0.5, 0.5, 5, 7),
    b("C", 20, 20, 25, 27),
    b("K1", 100, 100, 90, 95, "Kesa"),
    b("K2", 100, 100, 90, 95, "Kesa"),
  ];
  assert.deepEqual(inventoryLikeBeers(beers), []);
});

test("prazna polja ili bez jucerasnjih vrednosti -> ne broji se", () => {
  const beers = [
    { naziv: "A", tip: "Bure", entered: { izmereno: "20", stanjeUProgramu: "" }, prev: { prevVaga: 25, prevPos: 27 } },
    { naziv: "B", tip: "Bure", entered: { izmereno: "20", stanjeUProgramu: "20" }, prev: undefined },
    b("C", 20, 20, 25, 27),
    b("D", 30, 30, 35, 37),
  ];
  assert.deepEqual(inventoryLikeBeers(beers), []);
});

test("tekst upozorenja za popis", () => {
  const t = inventoryLikeText(["A", "B", "C"]);
  assert.ok(t.startsWith("Kod ovih bureta je PROGRAM isti kao VAGA: A, B, C."));
  assert.ok(t.includes("dugme „Popis“"));
});

test("nema nijednog piva sa jucerasnjim vrednostima (prvi dan) -> bez upozorenja", () => {
  assert.equal(isNoChangeDay([]), false);
  assert.equal(isNoChangeDay([bure({ izmereno: "", stanjeUProgramu: "" }, undefined)]), false);
});
