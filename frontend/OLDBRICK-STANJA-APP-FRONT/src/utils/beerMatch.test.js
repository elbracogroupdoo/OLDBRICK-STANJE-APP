import test from "node:test";
import assert from "node:assert/strict";
import { levenshtein, matchBeer, nameScore, normalizeName, similarity } from "./beerMatch.js";

// Aktivna piva na DEV-u (2026-12-17)
const BEERS = [
  "Haineken",
  "Kafa",
  "Kozel tamno",
  "Paulaner psenica",
  "Paulaner svetli",
  "Stara cigla IPA",
  "Stara cigla svetla",
  "Tuborg",
].map((nazivPiva, i) => ({ id: i + 1, nazivPiva }));

test("normalizeName: mala slova, bez kvacica i znakova", () => {
  assert.equal(normalizeName("  Paulaner Pšenica!! "), "paulaner psenica");
  assert.equal(normalizeName("Đurđevak ČĆŽ"), "djurdjevak ccz");
  assert.equal(normalizeName("“Kort tewno |"), "kort tewno");
});

test("levenshtein / similarity", () => {
  assert.equal(levenshtein("kozel", "kozel"), 0);
  assert.equal(levenshtein("tamno", "tauno"), 1);
  assert.equal(levenshtein("", "abc"), 3);
  assert.equal(similarity("tamno", "tauno"), 0.8);
});

test("nameScore: tacan naziv je 1, slican visok, nepovezan nizak", () => {
  assert.equal(nameScore("Kozel tamno", "Kozel tamno"), 1);
  assert.ok(nameScore("KozeL tauno", "Kozel tamno") > 0.8);
  assert.ok(nameScore("KozeL tauno", "Tuborg") < 0.3);
  // rec razdvojena na dva dela se i dalje prepoznaje
  assert.ok(nameScore("Pau laner svetli", "Paulaner svetli") > 0.9);
});

test("matchBeer: siguran pogodak se bira sam", () => {
  const r = matchBeer("Paulaner svetli", BEERS);
  assert.equal(r.best.nazivPiva, "Paulaner svetli");
  assert.equal(r.candidates.length, 3);
});

test("matchBeer: slicna piva blizu -> konobar bira, tacno je prvo", () => {
  const r = matchBeer(["Stara Cigla Sav", "Stam Cigla \\Po"], BEERS);
  assert.equal(r.best, null);
  assert.equal(r.candidates[0].beer.nazivPiva, "Stara cigla IPA");
  assert.equal(r.candidates[1].beer.nazivPiva, "Stara cigla svetla");
});

test("matchBeer: smece ili prazno -> nista se ne bira samo", () => {
  assert.equal(matchBeer(["xq zv"], BEERS).best, null);
  const empty = matchBeer(["", "  "], BEERS);
  assert.equal(empty.best, null);
  assert.ok(empty.candidates.every((c) => c.score === 0));
});

// Sta je Tesseract stvarno procitao sa papirica pisanih hemijskom (obicna i podebljana obrada)
const PHOTOS = [
  ["Paulaner psenica", ["Pavlaner Pouca", "Pavlaner P&emice"]],
  ["Kozel tamno", ["“Kort tewno", '"Koxd, izno']],
  ["Stara cigla IPA", ["Stara Cigla Sav", "Stam Cigla \\Po"]],
  ["Paulaner svetli", ["Pooulaver eti", "Poulaver Suetli"]],
  ["Stara cigla svetla", ["Sara Ciqky swetl", "4taca Gg sveči"]],
  ["Kozel tamno", ["KozeL tauno", "Koze, tauno"]],
  // druga proba u aplikaciji (2026-12-17)
  ["Paulaner psenica", ["Pavlaner Pgevica", "Pavlaner P&eice"]],
  ["Paulaner svetli", ["S SuLavec Suet", "Poulaver Sveti"]],
  ["Stara cigla svetla", ["Stara Galo svetla", "daca Clo swetla"]],
  ["Kozel tamno", ["Korel Aawno", 'Koze, "Uzsarnn']],
  ["Stara cigla IPA", ["i \\\nStara Qigls has)", "i \\\nStas Qigla 1PČ"]],
  ["Stara cigla IPA", ["Stan Cola 179", "Stas Gala (70\ne."]],
  ["Stara cigla IPA", ["Stara cigld 1%,", "Stars ciald {00"]],
  ["Paulaner psenica", ["Pau Lanoc Pearce", "pavlaner PSeicč"]],
];

for (const [expected, texts] of PHOTOS) {
  test(`matchBeer na slici sa telefona: ${texts[0]} -> ${expected}`, () => {
    const r = matchBeer(texts, BEERS);
    // nikad pogresno pivo samo od sebe; kad nije siguran, tacno je prvo u ponudi
    if (r.best) assert.equal(r.best.nazivPiva, expected);
    else assert.equal(r.candidates[0].beer.nazivPiva, expected);
  });
}
