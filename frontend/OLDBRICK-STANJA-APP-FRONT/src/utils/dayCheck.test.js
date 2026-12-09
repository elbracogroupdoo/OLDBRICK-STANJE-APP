// Pokretanje: npm test  (ugradjeni Node test runner, bez dodatnih paketa)
import test from "node:test";
import assert from "node:assert/strict";
import { isNoChangeDay } from "./dayCheck.js";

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

test("nema nijednog piva sa jucerasnjim vrednostima (prvi dan) -> bez upozorenja", () => {
  assert.equal(isNoChangeDay([]), false);
  assert.equal(isNoChangeDay([bure({ izmereno: "", stanjeUProgramu: "" }, undefined)]), false);
});
