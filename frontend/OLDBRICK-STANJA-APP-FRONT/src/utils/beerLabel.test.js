// Pokretanje: npm test
import test from "node:test";
import assert from "node:assert/strict";
import {
  principalAxes,
  straightenLabel,
  binarize,
  findTextLines,
  findStaraCiglaTag,
  isTagYellow,
  combineBeerEvidence,
  scalePanel,
} from "./beerLabel.js";
import { matchPrintedLabel, wordEvidence } from "./beerMatch.js";
import { LABEL_READS } from "./__fixtures__/label-reads.js";

const BEERS = [
  ["Haineken", 29], ["Kafa", 34], ["Kozel tamno", 32], ["Paulaner psenica", 31],
  ["Paulaner svetli", 30], ["Stara cigla IPA", 28], ["Stara cigla svetla", 27], ["Tuborg", 33],
].map(([nazivPiva, id]) => ({ id, nazivPiva }));
const byName = (n) => BEERS.find((b) => b.nazivPiva === n);

function image(w, h, color) {
  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) rgba.set([...color, 255], i * 4);
  return { rgba, w, h };
}

// Pravougaonik zarotiran oko (cx, cy) za ugao `deg`
function fillRotated(img, cx, cy, len, thick, deg, color) {
  const a = (deg * Math.PI) / 180;
  const ux = Math.cos(a), uy = Math.sin(a);
  const r = Math.ceil(Math.hypot(len, thick) / 2);
  for (let y = Math.max(0, cy - r); y < Math.min(img.h, cy + r); y++) {
    for (let x = Math.max(0, cx - r); x < Math.min(img.w, cx + r); x++) {
      const dx = x - cx, dy = y - cy;
      const along = dx * ux + dy * uy;
      const across = -dx * uy + dy * ux;
      if (Math.abs(along) <= len / 2 && Math.abs(across) <= thick / 2) img.rgba.set(color, (y * img.w + x) * 4);
    }
  }
}

// "Slovo": okvir 14 (duz reda) x 30 (preko reda); pravo slovo nikad nije pun pravougaonik.
// deg = ugao reda.
function letter(img, cx, cy, deg) {
  fillRotated(img, cx, cy, 14, 30, deg, [20, 20, 20]);
  fillRotated(img, cx, cy, 6, 20, deg, [150, 150, 150]);
}

test("glavne ose: ugao i duzine zarotiranog pravougaonika", () => {
  const w = 200, h = 200, pixels = [];
  const a = (30 * Math.PI) / 180;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = x - 100, dy = y - 100;
    if (Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) <= 60 && Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)) <= 15) pixels.push(y * w + x);
  }
  const ax = principalAxes(pixels, w);
  assert.ok(Math.abs((ax.angle * 180) / Math.PI - 30) < 1.5, `ugao ${(ax.angle * 180) / Math.PI}`);
  assert.ok(Math.abs(ax.length - 120) < 6 && Math.abs(ax.thickness - 30) < 4);
});

test("red slova pod uglom se nadje i ispravi u vodoravan polozaj", () => {
  const img = image(500, 400, [150, 150, 150]);
  // 7 "slova" (okviri 14x30) u redu pod uglom -40
  const a = (-40 * Math.PI) / 180;
  for (let i = -3; i <= 3; i++) letter(img, Math.round(250 + i * 30 * Math.cos(a)), Math.round(200 + i * 30 * Math.sin(a)), -40);
  const lines = findTextLines(img.rgba, img.w, img.h);
  assert.equal(lines.length, 1);
  const deg = (lines[0].angle * 180) / Math.PI;
  assert.ok(Math.abs(deg + 40) < 4 || Math.abs(deg - 140) < 4, `ugao ${deg}`);
  assert.equal(lines[0].letters, 7);
  const crop = straightenLabel(img.rgba, img.w, img.h, { ...lines[0], length: lines[0].length + 30, thickness: lines[0].thickness + 24 }, { outH: 60 });
  assert.ok(crop.width > crop.height * 2, "isecak je vodoravan");
  // srednji red isecka prolazi kroz sva slova (bocne strane okvira): ima i tamnih i svetlih piksela
  const mid = Math.floor(crop.height / 2);
  let dark = 0;
  for (let x = 0; x < crop.width; x++) if (crop.data[(mid * crop.width + x) * 4] < 80) dark++;
  assert.ok(dark > crop.width * 0.1 && dark < crop.width * 0.8, `tamno u srednjem redu: ${dark}/${crop.width}`);
});

test("natpis unutar vage (displeji + tastatura) se ne racuna", () => {
  const img = image(500, 400, [150, 150, 150]);
  for (let i = 0; i < 5; i++) letter(img, 100 + i * 25, 100, 0);
  const panel = scalePanel([{ x: 90, y: 80, width: 60, height: 20 }], img.w, img.h);
  assert.equal(findTextLines(img.rgba, img.w, img.h, { exclude: [panel] }).length, 0);
  assert.equal(findTextLines(img.rgba, img.w, img.h).length, 1);
});

test("crno-belo: senka preko papira ne stapa slova", () => {
  const w = 300, h = 80, data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const bg = 200 - (x / w) * 140; // papir od 200 do 60 (senka)
    const ink = x % 40 >= 15 && x % 40 < 25 && y > 20 && y < 60;
    const v = ink ? bg * 0.4 : bg;
    data.set([v, v, v, 255], (y * w + x) * 4);
  }
  const bw = binarize({ data, width: w, height: h });
  for (const x of [20, 140, 260]) assert.equal(bw.data[(40 * w + x) * 4], 0, `slovo na ${x}`);
  for (const x of [5, 130, 250]) assert.equal(bw.data[(40 * w + x) * 4], 255, `papir na ${x}`);
});

test("boja priveska: zuto (IPA) jeste, belo, sivo i zeleno (displej) nije", () => {
  assert.equal(isTagYellow(58, 47, 18), true); // IPA privezak u tamnoj slici (izmereno)
  assert.equal(isTagYellow(220, 190, 40), true);
  assert.equal(isTagYellow(49, 47, 44), false); // beli privezak u tamnoj slici
  assert.equal(isTagYellow(80, 225, 100), false); // displej vage
  assert.equal(isTagYellow(42, 46, 56), false); // plocice
});

test("privezak: velika zuta oblast = IPA, zuti prsten = svetla, poklopac/traka = nista", () => {
  const ipa = image(400, 400, [40, 40, 45]);
  fillRotated(ipa, 200, 200, 110, 110, 0, [200, 170, 30]);
  assert.equal(findStaraCiglaTag(ipa.rgba, ipa.w, ipa.h).kind, "ipa");

  const ring = image(400, 400, [40, 40, 45]);
  for (let a = 0; a < 360; a += 1) {
    const r = (a * Math.PI) / 180;
    // tanak rub kao na pravom privesku (popunjenost okvira ~0.08)
    fillRotated(ring, Math.round(200 + 80 * Math.cos(r)), Math.round(200 + 60 * Math.sin(r)), 4, 4, 0, [200, 170, 30]);
  }
  assert.equal(findStaraCiglaTag(ring.rgba, ring.w, ring.h).kind, "svetla");

  const cap = image(400, 400, [40, 40, 45]);
  fillRotated(cap, 200, 200, 40, 40, 0, [200, 170, 30]); // mali zuti poklopac
  assert.equal(findStaraCiglaTag(cap.rgba, cap.w, cap.h), null);

  const strip = image(400, 400, [40, 40, 45]);
  fillRotated(strip, 200, 200, 300, 30, 0, [200, 170, 30]); // zuta traka (okvir vage)
  assert.equal(findStaraCiglaTag(strip.rgba, strip.w, strip.h), null);

  // unutar vage se ne gleda
  assert.equal(findStaraCiglaTag(ipa.rgba, ipa.w, ipa.h, { exclude: [{ x: 100, y: 100, width: 200, height: 200 }] }), null);
});

test("komadi reci sa natpisa potvrdjuju rec naziva", () => {
  assert.ok(wordEvidence("aner", "paulaner") > 0.4);
  assert.ok(wordEvidence("psenicni", "psenica") >= 0.9); // rec sa papira
  assert.equal(wordEvidence("svetli", "svetli"), 1);
  assert.ok(wordEvidence("svetli", "svetla") < 1);
  assert.equal(wordEvidence("eni", "psenica"), 0); // 3 slova duge reci su slucajnost
  assert.ok(wordEvidence("koz", "kozel") > 0.5); // ... a kratke nisu
});

test("Stara cigla: privezak odlucuje izmedju svetle i IPA", () => {
  const text = matchPrintedLabel(["STARA CIGIA"], BEERS);
  const ipa = combineBeerEvidence(text, { kind: "ipa" }, BEERS);
  assert.equal(ipa.best.nazivPiva, "Stara cigla IPA");
  const svetlaWithBrand = combineBeerEvidence(text, { kind: "svetla" }, BEERS);
  assert.equal(svetlaWithBrand.best.nazivPiva, "Stara cigla svetla");
  // beli privezak bez procitanog teksta: predlog, ali konobar potvrdjuje
  const svetla = combineBeerEvidence(matchPrintedLabel([], BEERS), { kind: "svetla" }, BEERS);
  assert.equal(svetla.best, null);
  assert.equal(svetla.candidates[0].beer.nazivPiva, "Stara cigla svetla");
  // bez priveska ostaje odluka po tekstu
  assert.deepEqual(combineBeerEvidence(text, null, BEERS).best, text.best);
});

for (const c of LABEL_READS) {
  test(`prava slika ${c.name}: ${c.beer} (${c.kind})`, () => {
    const m = combineBeerEvidence(matchPrintedLabel(c.texts, BEERS), c.tag ? { kind: c.tag } : null, BEERS);
    const expected = byName(c.beer);
    if (c.kind === "auto") {
      assert.equal(m.best && m.best.nazivPiva, c.beer);
    } else {
      assert.equal(m.best, null, `ne sme sam da izabere (izabrao ${m.best && m.best.nazivPiva})`);
      const pos = m.candidates.findIndex((x) => x.beer.id === expected.id);
      if (c.kind === "first") assert.equal(pos, 0);
      else assert.ok(pos >= 0 && pos < 3, `pozicija ${pos}`);
    }
  });
}
