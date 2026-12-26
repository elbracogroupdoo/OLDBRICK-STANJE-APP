// Pokretanje: npm test
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { Buffer } from "node:buffer";
import {
  isBacklit,
  findDisplays,
  pickWeightDisplay,
  sharesToDigit,
  digitPitch,
  readScale,
  rotate90,
  UNSURE_CAP,
} from "./scaleDisplay.js";

// ---------- Sinteticka vaga: zeleni displeji i 7-segmentne cifre ----------

const SEGMENTS = {
  0: "abcdef", 1: "bc", 2: "abdeg", 3: "abcdg", 4: "bcfg",
  5: "acdfg", 6: "acdefg", 7: "abc", 8: "abcdefg", 9: "abcdfg",
};
const BG = [30, 30, 32];
const LIT = [80, 225, 100]; // zeleno pozadinsko svetlo
const INK = [40, 150, 50]; // upaljen segment (tamno na zelenom)
const GHOST = [72, 212, 92]; // ugasen segment, jedva vidljiv

function image(w, h) {
  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) rgba.set([...BG, 255], i * 4);
  return { rgba, w, h };
}

function fill(img, x0, y0, x1, y1, color, slant = 0, baseY = y1) {
  for (let y = Math.max(0, y0); y < Math.min(img.h, y1); y++) {
    const dx = Math.round(slant * (baseY - y)); // gornji redovi idu udesno (iskosene cifre)
    for (let x = x0 + dx; x < x1 + dx; x++) if (x >= 0 && x < img.w) img.rgba.set(color, (y * img.w + x) * 4);
  }
}

// Jedna cifra u okviru (x, y, sirina, visina); "senka" crta i ugasene segmente
function drawDigit(img, d, x, y, cw, chh, slant, ghost = true) {
  const t = Math.max(2, Math.round(chh * 0.12));
  const half = Math.round(chh / 2);
  const base = y + chh;
  const seg = {
    a: [x + t, y, x + cw - t, y + t],
    d: [x + t, y + chh - t, x + cw - t, y + chh],
    g: [x + t, y + half - Math.floor(t / 2), x + cw - t, y + half + Math.ceil(t / 2)],
    f: [x, y + t, x + t, y + half - 1],
    b: [x + cw - t, y + t, x + cw, y + half - 1],
    e: [x, y + half + 1, x + t, y + chh - t],
    c: [x + cw - t, y + half + 1, x + cw, y + chh - t],
  };
  for (const [name, [x0, y0, x1, y1]] of Object.entries(seg)) {
    const on = d !== " " && SEGMENTS[d].includes(name);
    if (on || ghost) fill(img, x0, y0, x1, y1, on ? INK : GHOST, slant, base);
  }
}

// Displej sa brojem poravnatim udesno, npr. "26.45" u 5 celija
function drawDisplay(img, rect, text, { slant = 0.12, cells = 5, ghost = true } = {}) {
  fill(img, rect.x, rect.y, rect.x + rect.width, rect.y + rect.height, LIT);
  const digits = text.replace(".", "");
  const dotAfter = text.includes(".") ? text.indexOf(".") - 1 : -1;
  const chh = Math.round(rect.height * 0.72);
  const pitch = Math.round(chh * 0.6);
  const cw = Math.round(pitch * 0.7);
  const y = rect.y + Math.round((rect.height - chh) / 2);
  const right = rect.x + rect.width - Math.round(rect.width * 0.08);
  const padded = digits.padStart(cells, " ");
  for (let i = 0; i < cells; i++) {
    const x = right - (cells - i) * pitch + (pitch - cw);
    drawDigit(img, padded[i], x, y, cw, chh, slant, ghost);
    const idx = i - (cells - digits.length);
    if (idx === dotAfter) {
      const s = Math.max(2, Math.round(chh * 0.12));
      fill(img, x + cw + 2, y + chh - s, x + cw + 2 + s, y + chh, INK, slant, y + chh);
    }
  }
}

function scale(text, opts) {
  const img = image(600, 500);
  drawDisplay(img, { x: 150, y: 60, width: 300, height: 100 }, text, opts);
  drawDisplay(img, { x: 150, y: 190, width: 300, height: 100 }, "0.00", opts); // UNIT PRICE
  drawDisplay(img, { x: 150, y: 320, width: 300, height: 100 }, "0.00", opts); // TOTAL PRICE
  return img;
}

// ---------- Testovi ----------

test("zeleno pozadinsko svetlo se razlikuje od ostatka scene", () => {
  assert.equal(isBacklit(...LIT), true);
  assert.equal(isBacklit(200, 200, 200), false); // belo
  assert.equal(isBacklit(60, 58, 20), false); // zut privezak u tamnoj slici
  assert.equal(isBacklit(42, 46, 56), false); // plocice
});

test("nalaze se tri displeja, a tezina je gornji", () => {
  const img = scale("26.45");
  const displays = findDisplays(img.rgba, img.w, img.h);
  assert.equal(displays.length, 3);
  assert.ok(displays[0].y < displays[1].y && displays[1].y < displays[2].y);
  const weight = pickWeightDisplay(displays);
  assert.ok(Math.abs(weight.y - 60) <= 2 && Math.abs(weight.x - 150) <= 2);
});

test("bez displeja nema citanja", () => {
  const img = image(300, 200);
  assert.equal(readScale(img.rgba, img.w, img.h), null);
});

test("sinteticka vaga: razni brojevi, iskosene cifre i senke ugasenih segmenata", () => {
  for (const text of ["26.45", "11.50", "18.00", "0.00", "3.79", "120.68", "45.13"]) {
    const img = scale(text);
    const r = readScale(img.rgba, img.w, img.h);
    assert.equal(r.text, text, `ocekivano ${text}, procitano ${r.text}`);
    assert.equal(r.decimalFound, true);
    assert.ok(r.confidence >= 0.8, `${text}: sigurnost ${r.confidence}`);
  }
});

test("sinteticka vaga: uspravne cifre i bez senki", () => {
  const img = scale("8.06", { slant: 0, ghost: false });
  const r = readScale(img.rgba, img.w, img.h);
  assert.equal(r.text, "8.06");
});

test("slika slikana polozeno (okrenuta za 90 stepeni) cita se na obe strane", () => {
  const img = scale("26.45");
  for (const dir of [1, -1]) {
    const rotated = rotate90(img.rgba, img.w, img.h, dir);
    const r = readScale(rotated, img.h, img.w);
    assert.equal(r.text, "26.45");
    assert.equal(r.rotated, -dir * 90);
  }
});

test("svaka cifra iz cistih segmenata je sigurna", () => {
  for (const [digit, on] of Object.entries(SEGMENTS)) {
    const shares = Object.fromEntries([..."abcdefg"].map((s) => [s, on.includes(s) ? 0.3 : 0.01]));
    const r = sharesToDigit(shares);
    assert.equal(r.digit, digit);
    assert.equal(r.prob, 1);
  }
});

test("bled segment ne menja cifru (6 sa ugasenim b nije 8; prava 6 sa slike)", () => {
  const six = { a: 0.69, b: 0.09, c: 1, d: 0.53, e: 0.68, f: 0.74, g: 0.67 };
  const r = sharesToDigit(six);
  assert.equal(r.digit, "6");
  assert.ok(r.prob >= 0.6);
  // 0 sa bledim desnim segmentom (odsjaj) i dalje 0, ne 6
  const zero = { a: 0.6, b: 0.28, c: 0.7, d: 1, e: 0.84, f: 0.71, g: 0.03 };
  assert.equal(sharesToDigit(zero).digit, "0");
});

test("razmak cifara iz desnih ivica, i kad se cifre raspadnu na crte", () => {
  // ostra slika 11.50: desne ivice 94, 138, 181, 226, visina cifara 77
  assert.ok(Math.abs(digitPitch([94, 138, 181, 226], 77) - 44) <= 1.5);
  // mutna slika: 1, pa 8 i 0 kao po dve uspravne crte; pravi razmak 34
  const p = digitPitch([88, 109, 122, 143, 156, 177, 190], 50);
  assert.ok(Math.abs(p - 34) <= 1.5, `razmak ${p}`);
});

// ---------- Prave slike sa telefona (samo isecak displeja, 1/2 velicine) ----------

const fixtures = JSON.parse(fs.readFileSync(new URL("./__fixtures__/scale-displays.json", import.meta.url)));

function fixtureImage(item) {
  const rgb = Buffer.from(item.rgb, "base64");
  const rgba = new Uint8Array(item.width * item.height * 4);
  for (let i = 0; i < item.width * item.height; i++) {
    rgba[i * 4] = rgb[i * 3];
    rgba[i * 4 + 1] = rgb[i * 3 + 1];
    rgba[i * 4 + 2] = rgb[i * 3 + 2];
    rgba[i * 4 + 3] = 255;
  }
  return rgba;
}

for (const item of fixtures.items) {
  test(`prava vaga: ${item.desc} (${item.expected})`, () => {
    const r = readScale(fixtureImage(item), item.width, item.height);
    assert.ok(r, "displej nije nadjen");
    if (item.sure) {
      assert.equal(r.text, item.expected);
      assert.equal(r.decimalFound, true);
      assert.ok(r.confidence > UNSURE_CAP, `sigurnost ${r.confidence}`);
    } else {
      // lose citanje mora biti oznaceno kao nesigurno (zuto u aplikaciji), nikad tiho pogresno
      assert.ok(r.text === item.expected || r.confidence < 0.8, `${r.text} sa sigurnoscu ${r.confidence}`);
    }
  });
}
