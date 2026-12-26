// Pokretanje: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { readingsOverview } from "./readingsOverview.js";
import { scanToForm, mergeScan } from "./scanTransfer.js";

const BEERS = [
  { id: 1, nazivPiva: "Stara cigla svetla", tipMerenja: "Bure", isActive: true },
  { id: 8, nazivPiva: "Tuborg", tipMerenja: "Kesa", brojTocilica: 2, isActive: true },
  { id: 9, nazivPiva: "Lav", tipMerenja: "Bure", isActive: true },
  { id: 10, nazivPiva: "Kafa", tipMerenja: "Kafa", isActive: true },
  { id: 99, nazivPiva: "Staro", tipMerenja: "Bure", isActive: false },
];

const R = (o) => ({ id: Math.random(), vrsta: "vaga", tocilica: null, adminVrednost: null, ...o });

test("skenirano -> polja forme: vaga, brojac po tocilici, kafa, prosuto; ispravka admina ima prednost", () => {
  const readings = [
    R({ idPiva: 1, vrednost: 40.15 }),
    R({ idPiva: 8, vrsta: "brojac", tocilica: 1, vrednost: 1234.5, adminVrednost: 1235.25 }),
    R({ idPiva: 10, vrednost: 1605.4 }),
    R({ idPiva: null, vrsta: "prosuto", vrednost: 2.5 }),
    R({ idPiva: 99, vrednost: 3 }), // neaktivno: nema polje
  ];
  const f = scanToForm(readingsOverview(BEERS, readings).rows);
  assert.deepEqual(f.beers, {
    1: { izmereno: "40.15" },
    8: { tocilice: { 1: "1235.25" } },
    10: { izmereno: "1605" },
  });
  assert.equal(f.prosuto, "2.5");
  assert.deepEqual(f.scanned.sort(), ["1-1", "10-1", "8-1", "prosuto"]);
  assert.deepEqual(f.missing, ["Tuborg T2", "Lav"]);
});

test("bez ocitavanja: sve fali, nista se ne popunjava", () => {
  const f = scanToForm(readingsOverview(BEERS, []).rows);
  assert.deepEqual(f.beers, {});
  assert.equal(f.prosuto, null);
  assert.deepEqual(f.missing, ["Stara cigla svetla", "Tuborg T1", "Tuborg T2", "Lav", "Kafa", "Prosuto (kanta)"]);
});

test("spajanje sa vec unetim: PROGRAM i neposlata tocilica ostaju", () => {
  const values = {
    1: { izmereno: "39", stanjeUProgramu: "120" },
    8: { tocilice: { 1: "1000", 2: "2000" }, stanjeUProgramu: "50" },
  };
  const out = mergeScan(values, { 1: { izmereno: "40.15" }, 8: { tocilice: { 1: "1235.25" } }, 9: { izmereno: "12" } });
  assert.deepEqual(out, {
    1: { izmereno: "40.15", stanjeUProgramu: "120" },
    8: { tocilice: { 1: "1235.25", 2: "2000" }, stanjeUProgramu: "50" },
    9: { izmereno: "12" },
  });
  assert.deepEqual(values[1], { izmereno: "39", stanjeUProgramu: "120" }, "ulaz se ne menja");
});
