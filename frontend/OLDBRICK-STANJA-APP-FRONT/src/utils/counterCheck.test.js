// Pokretanje: npm test  (ugradjeni Node test runner, bez dodatnih paketa)
import test from "node:test";
import assert from "node:assert/strict";
import {
  checkKesaCounter,
  counterWarningDetails,
  counterWarningLines,
  checkCounterJumpWithoutPos,
  counterJumpLine,
  scaleConsumption,
} from "./counterCheck.js";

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

// ---------- Task 015: brojac skocio, POS nije (nedostaje Pranje) ----------

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.001, `${actual} != ${expected}`);

test("05.02. Tuborg: brojac +32.37, POS prodato 2.80 -> upozorenje", () => {
  const w = checkCounterJumpWithoutPos({
    ...kesa,
    entered: { izmereno: "1032.37", stanjeUProgramu: "97.20" },
    prev: { prevVaga: 1000, prevPos: 100 },
  });
  near(w.brojac, 32.37);
  near(w.posProdato, 2.8);
  near(w.visak, 29.57);
});

test("28.04. Haineken (najblazi dan bez Pranja): brojac +25.01, POS 13.50 -> upozorenje", () => {
  const w = checkCounterJumpWithoutPos({
    ...kesa,
    entered: { izmereno: "125.01", stanjeUProgramu: "86.50" },
    prev: { prevVaga: 100, prevPos: 100 },
  });
  assert.ok(w);
});

test("kontraprimer 25.04. Tuborg: brojac +33.74, POS 30.80 -> nema upozorenja", () => {
  const w = checkCounterJumpWithoutPos({
    ...kesa,
    entered: { izmereno: "133.74", stanjeUProgramu: "69.20" },
    prev: { prevVaga: 100, prevPos: 100 },
  });
  assert.equal(w, null);
});

test("jak promet 26.10. Tuborg: brojac +87.48, POS 74.80 (visak 12.68, ali samo 14%) -> nema upozorenja", () => {
  const w = checkCounterJumpWithoutPos({
    ...kesa,
    entered: { izmereno: "187.48", stanjeUProgramu: "25.20" },
    prev: { prevVaga: 100, prevPos: 100 },
  });
  assert.equal(w, null);
});

test("visak ispod 10 L nema upozorenja (17.07. Haineken: +15.95, POS 7.85)", () => {
  const w = checkCounterJumpWithoutPos({
    ...kesa,
    entered: { izmereno: "115.95", stanjeUProgramu: "92.15" },
    prev: { prevVaga: 100, prevPos: 100 },
  });
  assert.equal(w, null);
});

test("uneto Pranje: juce brojac je brojac posle pranja, pa nema upozorenja", () => {
  // bez Pranja juce 1000; posle pranja pocetni brojac 1030, danas 1032.37
  const w = checkCounterJumpWithoutPos({
    ...kesa,
    entered: { izmereno: "1032.37", stanjeUProgramu: "97.20" },
    prev: { prevVaga: 1030, prevPos: 100 },
  });
  assert.equal(w, null);
});

test("dopuna: juce POS vec sadrzi dopunu, pa POS prodato je stvarno", () => {
  // juce POS 20 + dopuna 80 = 100 (snapshot); danas 70 -> prodato 30, brojac +31
  const w = checkCounterJumpWithoutPos({
    ...kesa,
    entered: { izmereno: "131", stanjeUProgramu: "70" },
    prev: { prevVaga: 100, prevPos: 100 },
  });
  assert.equal(w, null);
});

test("prazan POS ili brojac, nije kesa ili nema jucerasnjih vrednosti: nema upozorenja", () => {
  const prev = { prevVaga: 100, prevPos: 100 };
  assert.equal(checkCounterJumpWithoutPos({ ...kesa, entered: { izmereno: "150", stanjeUProgramu: "" }, prev }), null);
  assert.equal(checkCounterJumpWithoutPos({ ...kesa, entered: { izmereno: "", stanjeUProgramu: "99" }, prev }), null);
  assert.equal(checkCounterJumpWithoutPos({ isKesa: false, tapCount: 1, entered: { izmereno: "150", stanjeUProgramu: "99" }, prev }), null);
  assert.equal(checkCounterJumpWithoutPos({ ...kesa, entered: { izmereno: "150", stanjeUProgramu: "99" }, prev: undefined }), null);
  assert.equal(checkCounterJumpWithoutPos({ ...kesa, entered: { izmereno: "150", stanjeUProgramu: "99" }, prev: { prevVaga: 100, prevPos: null } }), null);
});

test("vise tocilica: zbir promena po tocilicama prema POS-u", () => {
  const prev = { prevPos: 100, prevTocilice: [{ tocilica: 1, start: 1000 }, { tocilica: 2, start: 200 }] };
  // +20 i +12.37 = +32.37, POS prodato 2.80
  const w = checkCounterJumpWithoutPos({
    isKesa: true,
    tapCount: 2,
    entered: { tocilice: { 1: "1020", 2: "212.37" }, stanjeUProgramu: "97.20" },
    prev,
  });
  near(w.brojac, 32.37);
});

test("vise tocilica: nisu unete sve tocilice -> nema upozorenja", () => {
  const prev = { prevPos: 100, prevTocilice: [{ tocilica: 1, start: 1000 }, { tocilica: 2, start: 200 }] };
  const w = checkCounterJumpWithoutPos({
    isKesa: true,
    tapCount: 2,
    entered: { tocilice: { 1: "1050", 2: "" }, stanjeUProgramu: "99" },
    prev,
  });
  assert.equal(w, null);
});

test("tekst upozorenja za skok brojaca", () => {
  assert.equal(
    counterJumpLine({ brojac: 32.37, posProdato: 2.8, visak: 29.57 }),
    "brojač +32.37 L, a POS prodato 2.80 L (razlika 29.57 L)",
  );
});

// ---------- Potrosnja VAGA / BROJAC (task 034) ----------

test("bure: potrosnja vage = juce - danas", () => {
  near(scaleConsumption({ isKesa: false, tapCount: 1, entered: { izmereno: "38.5" }, prev: { prevVaga: 50 } }), 11.5);
});

test("kesa jedan brojac: potrosnja = danas - juce", () => {
  near(scaleConsumption({ isKesa: true, tapCount: 1, entered: { izmereno: "1032.37" }, prev: { prevVaga: 1000 } }), 32.37);
});

test("kesa vise tocilica: zbir po tocilicama", () => {
  const prev = { prevVaga: 1200, prevTocilice: [{ tocilica: 1, start: 1000 }, { tocilica: 2, start: 200 }] };
  near(scaleConsumption({ isKesa: true, tapCount: 2, entered: { tocilice: { 1: "1020", 2: "212.37" } }, prev }), 32.37);
});

test("kesa vise tocilica: nisu unete sve tocilice -> nema potrosnje", () => {
  const prev = { prevTocilice: [{ tocilica: 1, start: 1000 }, { tocilica: 2, start: 200 }] };
  assert.equal(scaleConsumption({ isKesa: true, tapCount: 2, entered: { tocilice: { 1: "1020" } }, prev }), null);
});

test("potrosnja vage: prazno polje ili nema juce -> null", () => {
  assert.equal(scaleConsumption({ isKesa: false, tapCount: 1, entered: { izmereno: "" }, prev: { prevVaga: 50 } }), null);
  assert.equal(scaleConsumption({ isKesa: false, tapCount: 1, entered: { izmereno: "40" }, prev: { prevVaga: null } }), null);
  assert.equal(scaleConsumption({ isKesa: false, tapCount: 1, entered: { izmereno: "40" }, prev: undefined }), null);
});
