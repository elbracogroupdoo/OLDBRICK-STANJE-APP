// Pokretanje: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { readingsOverview } from "./readingsOverview.js";
import { sortByArticleOrder } from "./articleOrder.js";

const BEERS = [
  { id: 33, nazivPiva: "Tuborg", tipMerenja: "kesa", brojTocilica: 2, isActive: true },
  { id: 30, nazivPiva: "Paulaner svetli", tipMerenja: "bure", isActive: true },
  { id: 29, nazivPiva: "Haineken", tipMerenja: "Kesa ", brojTocilica: 1, isActive: true },
  { id: 27, nazivPiva: "Stara cigla svetla", tipMerenja: "bure", isActive: true },
  { id: 40, nazivPiva: "Kozel tamno", tipMerenja: "bure", isActive: false },
  { id: 50, nazivPiva: "Novo pivo", tipMerenja: "bure", isActive: true },
  { id: 34, nazivPiva: "Kafa", tipMerenja: "Kafa", isActive: true },
];

test("redosled kao u dnevnom unosu, nepoznata piva na kraju", () => {
  assert.deepEqual(
    sortByArticleOrder(BEERS).map((b) => b.nazivPiva),
    ["Stara cigla svetla", "Haineken", "Paulaner svetli", "Kozel tamno", "Tuborg", "Kafa", "Novo pivo"],
  );
});

test("samo aktivna piva; kesa sa 2 tocilice = 2 reda; vrsta po tipu merenja", () => {
  const { rows, sent, total } = readingsOverview(BEERS, []);
  assert.deepEqual(
    rows.map((r) => [r.name, r.tap, r.kind]),
    [
      ["Stara cigla svetla", 1, "vaga"],
      ["Haineken", 1, "brojac"],
      ["Paulaner svetli", 1, "vaga"],
      ["Tuborg", 1, "brojac"],
      ["Tuborg", 2, "brojac"],
      ["Kafa", 1, "kafa"],
      ["Novo pivo", 1, "vaga"],
      ["Prosuto (kanta)", 1, "prosuto"],
    ],
  );
  assert.equal(sent, 0);
  assert.equal(total, 8);
});

test("ocitavanje ide na svoje pivo i tocilicu; bez tocilice = tocilica 1", () => {
  const readings = [
    { id: 1, idPiva: 30, tocilica: null, vrsta: "vaga", vrednost: 40.15 },
    { id: 2, idPiva: 33, tocilica: 2, vrsta: "brojac", vrednost: 465.04 },
    { id: 3, idPiva: 29, tocilica: 1, vrsta: "brojac", vrednost: 6158.3 },
  ];
  const { rows, sent, total } = readingsOverview(BEERS, readings);
  const by = Object.fromEntries(rows.map((r) => [r.key, r.reading && r.reading.id]));
  assert.deepEqual(by, { "27-1": null, "29-1": 3, "30-1": 1, "33-1": null, "33-2": 2, "34-1": null, "50-1": null, prosuto: null });
  assert.equal(sent, 3);
  assert.equal(total, 8);
});

test("ocitavanje za neaktivno pivo se ne gubi: red na kraju, ne racuna se u poslato", () => {
  const { rows, sent, total } = readingsOverview(BEERS, [
    { id: 9, idPiva: 40, tocilica: null, vrsta: "vaga", vrednost: 12, nazivPiva: "Kozel tamno" },
  ]);
  const last = rows[rows.length - 1];
  assert.equal(last.extra, true);
  assert.equal(last.name, "Kozel tamno");
  assert.equal(last.reading.id, 9);
  assert.equal(sent, 0);
  assert.equal(total, 8);
});

test("prosuto: uvek red na kraju liste piva, bez piva; racuna se u poslato", () => {
  const { rows, sent, total } = readingsOverview(BEERS, [
    { id: 11, idPiva: null, tocilica: null, vrsta: "prosuto", vrednost: 2.5 },
  ]);
  const row = rows.find((r) => r.key === "prosuto");
  assert.equal(row.kind, "prosuto");
  assert.equal(row.reading.id, 11);
  assert.equal(rows.filter((r) => r.extra).length, 0); // nije "nije u listi"
  assert.equal(sent, 1);
  assert.equal(total, 8);
});
