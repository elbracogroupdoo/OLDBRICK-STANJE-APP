// Pokretanje: npm test  (ugradjeni Node test runner, bez dodatnih paketa)
import test from "node:test";
import assert from "node:assert/strict";
import { checkKesaCounter, counterWarningDetails, counterWarningLines } from "./counterCheck.js";

const kesa = { isKesa: true, tapCount: 1 };

test("brojac manji od jucerasnjeg daje upozorenje (slucaj Tuborg 26.08.)", () => {
  const w = checkKesaCounter({
    ...kesa,
    entered: { izmereno: "2106.37" },
    prev: { prevVaga: 4693.17 },
  });
  assert.deepEqual(w, [{ tocilica: null, prev: 4693.17, entered: 2106.37 }]);
});

test("isti ili veci brojac nema upozorenja", () => {
  assert.equal(checkKesaCounter({ ...kesa, entered: { izmereno: "4693.17" }, prev: { prevVaga: 4693.17 } }).length, 0);
  assert.equal(checkKesaCounter({ ...kesa, entered: { izmereno: "4700" }, prev: { prevVaga: 4693.17 } }).length, 0);
});

test("prazno ili neispravno polje nema upozorenja", () => {
  for (const izmereno of ["", undefined, null, "abc"]) {
    assert.equal(checkKesaCounter({ ...kesa, entered: { izmereno }, prev: { prevVaga: 10 } }).length, 0);
  }
});

test("nema jucerasnje vrednosti ili nije kesa: nema upozorenja", () => {
  assert.equal(checkKesaCounter({ ...kesa, entered: { izmereno: "1" }, prev: { prevVaga: null } }).length, 0);
  assert.equal(checkKesaCounter({ ...kesa, entered: { izmereno: "1" }, prev: undefined }).length, 0);
  assert.equal(checkKesaCounter({ isKesa: false, tapCount: 1, entered: { izmereno: "1" }, prev: { prevVaga: 10 } }).length, 0);
});

test("posle Pranja juce vrednost je pocetni brojac, pa nema upozorenja", () => {
  // Pranje: pocetni brojac 2102.57; uneto 2106.37
  assert.equal(checkKesaCounter({ ...kesa, entered: { izmereno: "2106.37" }, prev: { prevVaga: 2102.57 } }).length, 0);
});

test("vise tocilica: upozorenje samo za tocilicu sa manjim brojacem", () => {
  const w = checkKesaCounter({
    isKesa: true,
    tapCount: 2,
    entered: { tocilice: { 1: "2950", 2: "100" } },
    prev: { prevTocilice: [{ tocilica: 1, start: 2949.15 }, { tocilica: 2, start: 278.74 }] },
  });
  assert.deepEqual(w, [{ tocilica: 2, prev: 278.74, entered: 100 }]);
});

test("vise tocilica: nepopunjene ili nepoznate tocilice se preskacu", () => {
  const w = checkKesaCounter({
    isKesa: true,
    tapCount: 3,
    entered: { tocilice: { 1: "1", 2: "" } },
    prev: { prevTocilice: [{ tocilica: 1, start: 5 }, { tocilica: 2, start: 5 }] },
  });
  assert.deepEqual(w, [{ tocilica: 1, prev: 5, entered: 1 }]);
});

test("tekst upozorenja", () => {
  assert.deepEqual(counterWarningLines([{ tocilica: null, prev: 4693.17, entered: 2106.37 }]), [
    "brojač (2106.37) je manji od jučerašnjeg (4693.17)",
  ]);
  assert.deepEqual(counterWarningLines([{ tocilica: 2, prev: 278.74, entered: 100 }]), [
    "točilica 2: brojač (100.00) je manji od jučerašnjeg (278.74)",
  ]);
});

test("kratke linije za prikaz", () => {
  assert.deepEqual(counterWarningDetails([{ tocilica: null, prev: 4693.17, entered: 2106.37 }]), ["uneto 2106.37, juče 4693.17"]);
  assert.deepEqual(counterWarningDetails([{ tocilica: 2, prev: 278.74, entered: 100 }]), ["Točilica 2: uneto 100.00, juče 278.74"]);
});
