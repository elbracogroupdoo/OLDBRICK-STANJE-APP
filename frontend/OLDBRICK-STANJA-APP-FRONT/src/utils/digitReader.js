// Citanje rukom pisanih cifara bez Tesseract-a (task 032).
// Ociscena maska (extractDigits) -> pojedinacne cifre -> 28x28 kao MNIST -> mala CNN.
// Model (tezine) je u digitModel.json; trenira se skriptom scripts/train-digit-model.mjs.
// Sve funkcije rade nad nizovima, bez DOM-a, da bi mogle da se testiraju.
import { DIGIT_H, scaleMaskBox, thicken } from "./imagePrep.js";

// Za cifre visine DIGIT_H (56 px): spaja prekide u potezu do ~2*2 px
const JOIN_RADIUS = 2;

// Komponente povezane u 8 pravaca: [{ x, y, width, height, area, pixels: [indeksi] }]
export function connectedComponents(mask, w, h) {
  const label = new Int32Array(w * h);
  const comps = [];
  const stack = [];
  for (let start = 0; start < w * h; start++) {
    if (!mask[start] || label[start]) continue;
    const id = comps.length + 1;
    const pixels = [];
    let minX = w, minY = h, maxX = -1, maxY = -1;
    label[start] = id;
    stack.push(start);
    while (stack.length) {
      const i = stack.pop();
      pixels.push(i);
      const x = i % w;
      const y = (i - x) / w;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= w) continue;
          const j = ny * w + nx;
          if (mask[j] && !label[j]) {
            label[j] = id;
            stack.push(j);
          }
        }
      }
    }
    comps.push({ x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1, area: pixels.length, pixels });
  }
  return comps;
}

function mergeTwo(a, b) {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x,
    y,
    width: Math.max(a.x + a.width, b.x + b.width) - x,
    height: Math.max(a.y + a.height, b.y + b.height) - y,
    area: a.area + b.area,
    pixels: a.pixels.concat(b.pixels),
  };
}

function median(values) {
  const s = [...values].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
}

// Deli sirok deo (dve ili vise spojenih cifara) na najtanjim mestima izmedju njih
export function splitWide(group, w, digitH, forcedParts) {
  const parts = forcedParts || Math.round(group.width / (0.75 * digitH));
  if (parts < 2) return [group];
  const cols = new Int32Array(group.width);
  for (const i of group.pixels) cols[(i % w) - group.x]++;
  const cuts = [];
  for (let k = 1; k < parts; k++) {
    const center = Math.round((group.width * k) / parts);
    const r = Math.round(group.width / parts / 3);
    let best = center;
    for (let c = Math.max(1, center - r); c <= Math.min(group.width - 2, center + r); c++)
      if (cols[c] < cols[best]) best = c;
    cuts.push(group.x + best);
  }
  const bounds = [group.x, ...cuts, group.x + group.width];
  const out = [];
  for (let k = 0; k < bounds.length - 1; k++) {
    const pixels = group.pixels.filter((i) => {
      const x = i % w;
      return x >= bounds[k] && x < bounds[k + 1];
    });
    if (pixels.length) out.push(boxOf(pixels, w));
  }
  return out;
}

function boxOf(pixels, w) {
  let minX = Infinity, minY = Infinity, maxX = -1, maxY = -1;
  for (const i of pixels) {
    const x = i % w;
    const y = (i - x) / w;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1, area: pixels.length, pixels };
}

// Maska -> cifre sleva nadesno. Delovi iste cifre (npr. crta kod 5, dva poteza kod 4) se spajaju,
// tackice i sitni tragovi se izbacuju, spojene cifre se dele.
export function segmentDigits(mask, w, h) {
  const all = connectedComponents(mask, w, h);
  if (!all.length) return [];
  const maxH = Math.max(...all.map((g) => g.height));
  // sitni tragovi (tacka, mrlja) ne mogu biti delovi cifara; tacka moze biti decimalni znak (dole)
  const isTiny = (g) => g.height < maxH * 0.12 && g.width < maxH * 0.25;
  let groups = all.filter((g) => !isTiny(g));
  const small = all.filter(isTiny);

  // spajanje delova koji se po sirini preklapaju (jedan iznad drugog = ista cifra)
  let merged = true;
  while (merged) {
    merged = false;
    groups.sort((a, b) => a.x - b.x);
    outer: for (let i = 0; i < groups.length; i++) {
      for (let j = i + 1; j < groups.length; j++) {
        const a = groups[i], b = groups[j];
        const overlap = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
        // i po visini moraju biti blizu (mrlja daleko iznad cifre nije njen deo)
        const gap = Math.max(a.y, b.y) - Math.min(a.y + a.height, b.y + b.height);
        if (
          overlap >= 0.5 * Math.min(a.width, b.width) &&
          gap <= 0.5 * Math.max(a.height, b.height) &&
          !looksLikeCommaAfter(a.height >= b.height ? a : b, a.height >= b.height ? b : a)
        ) {
          groups.splice(j, 1);
          groups[i] = mergeTwo(a, b);
          merged = true;
          break outer;
        }
      }
    }
  }

  // cifre su priblizno iste visine; ono sto je mnogo nize je trag, ne cifra
  const digitH = median(groups.map((g) => g.height));
  small.push(...groups.filter((g) => g.height < digitH * 0.45));
  // mnogo vise od ostalih (spirala sveske, ivica) takodje nije cifra
  groups = groups.filter((g) => g.height >= digitH * 0.45 && g.height <= digitH * 1.6);
  // cifre stoje u istom redu; trag iznad/ispod reda (ivica prsta, senka) se izbacuje
  const bandTop = median(groups.map((g) => g.y));
  const bandBottom = median(groups.map((g) => g.y + g.height));
  // Veci zarez je skoro visok kao cifra (citao se kao 1), ali pocinje tek u donjoj polovini
  // reda, a svaka cifra pocinje pri vrhu: to nije cifra, nego kandidat za zarez.
  const startsLow = (g) => isCommaShape(g, bandTop, bandBottom);
  small.push(...groups.filter(startsLow));
  groups = groups.filter((g) => !startsLow(g));
  if (!groups.length) return [];
  groups = groups.filter((g) => {
    const overlap = Math.min(bandBottom, g.y + g.height) - Math.max(bandTop, g.y);
    return overlap >= 0.5 * Math.min(g.height, bandBottom - bandTop);
  });
  if (!groups.length) return [];
  const tallest = Math.max(...groups.map((g) => g.height));
  const digits = groups.flatMap((g) => (g.width > 1.15 * tallest ? splitWide(g, w, tallest) : [g]));
  const seps = findSeparators(small, digits, bandTop, bandBottom).map((s) => ({ ...s, sep: true }));
  return digits.concat(seps).sort((a, b) => a.x - b.x);
}

// Oblik zareza u redu: uzan, nizi od cifre, pocinje tek u donjoj polovini reda
function isCommaShape(g, bandTop, bandBottom) {
  const bandH = bandBottom - bandTop;
  return g.y >= bandTop + 0.45 * bandH && g.height < 0.8 * bandH && g.width < 0.5 * bandH;
}

// Pri spajanju delova: zarez odmah desno od cifre (npr. "1,") nije njen deo.
// Pocinje u donjoj polovini cifre, spusta se ispod nje i lezi na njenoj desnoj ivici.
function looksLikeCommaAfter(big, part) {
  const cx = part.x + part.width / 2;
  return (
    part.y >= big.y + 0.5 * big.height &&
    part.y + part.height >= big.y + big.height + 0.1 * big.height &&
    cx >= big.x + 0.8 * big.width
  );
}

// Decimalni zarez/tacka: mali deo na dnu reda (ili malo ispod), izmedju dve cifre
function findSeparators(small, digits, bandTop, bandBottom) {
  const bandH = bandBottom - bandTop;
  const centerX = (g) => g.x + g.width / 2;
  return small.filter((s) => {
    if (s.height >= 0.8 * bandH || s.width >= 0.5 * bandH) return false;
    if (Math.max(s.width, s.height) < 0.06 * bandH) return false; // mrlja
    const cy = s.y + s.height / 2;
    const low = cy >= bandTop + 0.65 * bandH || isCommaShape(s, bandTop, bandBottom);
    if (!low || s.y > bandBottom + 0.3 * bandH) return false;
    const cx = centerX(s);
    // ne lezi u cifri (onda je njen otkinut deo) i ima cifru i levo i desno
    if (digits.some((d) => cx > d.x && cx < d.x + d.width)) return false;
    return digits.some((d) => centerX(d) < cx) && digits.some((d) => centerX(d) > cx);
  });
}

// Koliko odvojenih poteza (neprekidnih nizova tinte) sece kolonu x unutar dela
export function strokesAtColumn(group, w, x) {
  const ys = group.pixels.filter((i) => i % w === x).map((i) => Math.floor(i / w)).sort((a, b) => a - b);
  let runs = 0;
  for (let k = 0; k < ys.length; k++) if (k === 0 || ys[k] !== ys[k - 1] + 1) runs++;
  return runs;
}

// Debljina poteza u pikselima: povrsina / (polovina obima)
function strokeWidth(pixels, set, w) {
  let edge = 0;
  for (const i of pixels) {
    if (!set.has(i - 1) || !set.has(i + 1) || !set.has(i - w) || !set.has(i + w)) edge++;
  }
  return edge ? (2 * pixels.length) / edge : 1;
}

// Jedna cifra -> 28x28 (0..1) kao u MNIST-u: duza strana 20 px, tezisna tacka u centru,
// potez podebljan ako je tanak (tanka hemijska) jer je MNIST pisan debljim potezom.
export function toMnist(digit, w) {
  const set = new Set(digit.pixels);
  const box = 20 / Math.max(digit.width, digit.height);
  const stroke = strokeWidth(digit.pixels, set, w) * box;
  const grow = stroke < 2 ? Math.min(4, Math.ceil((2 / box - strokeWidth(digit.pixels, set, w)) / 2)) : 0;

  // lokalna maska (sa mestom za podebljanje)
  const pad = grow;
  const lw = digit.width + 2 * pad;
  const lh = digit.height + 2 * pad;
  const local = new Uint8Array(lw * lh);
  for (const i of digit.pixels) {
    const x = (i % w) - digit.x + pad;
    const y = Math.floor(i / w) - digit.y + pad;
    for (let dy = -grow; dy <= grow; dy++)
      for (let dx = -grow; dx <= grow; dx++) {
        if (dx * dx + dy * dy > grow * grow + grow) continue;
        local[(y + dy) * lw + x + dx] = 1;
      }
  }

  // smanjivanje usrednjavanjem (daje sive ivice kao u MNIST-u)
  const s = 20 / Math.max(lw, lh);
  const ow = Math.max(1, Math.round(lw * s));
  const oh = Math.max(1, Math.round(lh * s));
  const small = new Float32Array(ow * oh);
  const cnt = new Float32Array(ow * oh);
  for (let y = 0; y < lh; y++) {
    const oy = Math.min(oh - 1, Math.floor(y * s));
    for (let x = 0; x < lw; x++) {
      const o = oy * ow + Math.min(ow - 1, Math.floor(x * s));
      small[o] += local[y * lw + x];
      cnt[o]++;
    }
  }
  let mass = 0, cx = 0, cy = 0;
  for (let y = 0; y < oh; y++)
    for (let x = 0; x < ow; x++) {
      const o = y * ow + x;
      const v = cnt[o] ? Math.min(1, (small[o] / cnt[o]) * 1.3) : 0;
      small[o] = v;
      mass += v;
      cx += v * x;
      cy += v * y;
    }
  const offX = Math.round(14 - (mass ? cx / mass : ow / 2) - 0.5);
  const offY = Math.round(14 - (mass ? cy / mass : oh / 2) - 0.5);
  const out = new Float32Array(784);
  for (let y = 0; y < oh; y++)
    for (let x = 0; x < ow; x++) {
      const tx = x + offX;
      const ty = y + offY;
      if (tx >= 0 && ty >= 0 && tx < 28 && ty < 28) out[ty * 28 + tx] = small[y * ow + x];
    }
  return out;
}

function decodeFloats(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Float32Array(bytes.buffer);
}

// JSON iz treninga -> tezine
export function loadDigitModel(json) {
  const m = { ...json.arch };
  for (const k of ["w1", "b1", "w2", "b2", "w3", "b3", "w4", "b4"]) m[k] = decodeFloats(json[k]);
  return m;
}

// 28x28 -> verovatnoce za 0..9 (conv5 relu pool -> conv5 relu pool -> fc relu -> fc softmax)
export function classifyDigit(model, x) {
  const { C1, C2, H, w1, b1, w2, b2, w3, b3, w4, b4 } = model;
  const p1 = new Float32Array(C1 * 144);
  for (let c = 0; c < C1; c++)
    for (let y = 0; y < 12; y++)
      for (let xx = 0; xx < 12; xx++) {
        let best = 0;
        for (let dy = 0; dy < 2; dy++)
          for (let dx = 0; dx < 2; dx++) {
            const oy = 2 * y + dy, ox = 2 * xx + dx;
            let s = b1[c];
            for (let ky = 0; ky < 5; ky++)
              for (let kx = 0; kx < 5; kx++) s += w1[c * 25 + ky * 5 + kx] * x[(oy + ky) * 28 + ox + kx];
            if (s > best) best = s;
          }
        p1[c * 144 + y * 12 + xx] = best;
      }
  const p2 = new Float32Array(C2 * 16);
  for (let o = 0; o < C2; o++)
    for (let y = 0; y < 4; y++)
      for (let xx = 0; xx < 4; xx++) {
        let best = 0;
        for (let dy = 0; dy < 2; dy++)
          for (let dx = 0; dx < 2; dx++) {
            const oy = 2 * y + dy, ox = 2 * xx + dx;
            let s = b2[o];
            for (let c = 0; c < C1; c++)
              for (let ky = 0; ky < 5; ky++)
                for (let kx = 0; kx < 5; kx++)
                  s += w2[((o * C1 + c) * 5 + ky) * 5 + kx] * p1[c * 144 + (oy + ky) * 12 + ox + kx];
            if (s > best) best = s;
          }
        p2[o * 16 + y * 4 + xx] = best;
      }
  const hidden = new Float32Array(H);
  for (let j = 0; j < H; j++) {
    let s = b3[j];
    for (let i = 0; i < C2 * 16; i++) s += w3[j * C2 * 16 + i] * p2[i];
    hidden[j] = s > 0 ? s : 0;
  }
  const z = new Float32Array(10);
  let mx = -Infinity;
  for (let k = 0; k < 10; k++) {
    let s = b4[k];
    for (let j = 0; j < H; j++) s += w4[k * H + j] * hidden[j];
    z[k] = s;
    if (s > mx) mx = s;
  }
  let sum = 0;
  for (let k = 0; k < 10; k++) {
    z[k] = Math.exp(z[k] - mx);
    sum += z[k];
  }
  for (let k = 0; k < 10; k++) z[k] /= sum;
  return z;
}

// 28x28 zarotirano (rad), skalirano i pomereno oko centra (bilinearno)
export function warpDigit(x, angle, scale, tx, ty) {
  const out = new Float32Array(784);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const px = (a, b) => (a < 0 || b < 0 || a > 27 || b > 27 ? 0 : x[b * 28 + a]);
  for (let v = 0; v < 28; v++)
    for (let u = 0; u < 28; u++) {
      const dx = (u - 13.5 - tx) / scale;
      const dy = (v - 13.5 - ty) / scale;
      const X = c * dx + s * dy + 13.5;
      const Y = -s * dx + c * dy + 13.5;
      const x0 = Math.floor(X);
      const y0 = Math.floor(Y);
      const fx = X - x0;
      const fy = Y - y0;
      out[v * 28 + u] =
        px(x0, y0) * (1 - fx) * (1 - fy) + px(x0 + 1, y0) * fx * (1 - fy) +
        px(x0, y0 + 1) * (1 - fx) * fy + px(x0 + 1, y0 + 1) * fx * fy;
    }
  return out;
}

const VIEW_ANGLES = [-0.15, 0, 0.15];
const VIEW_SCALES = [0.9, 1, 1.1];
const VIEW_SHIFTS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];

// Ista cifra iz vise malo drugacijih "pogleda" (nagib, velicina, pomeraj), prosek verovatnoca.
// Rukopis koji odstupa od MNIST-a (npr. 3 sa ravnim vrhom) tako se cita stabilnije (task 032).
export function classifyDigitViews(model, x) {
  const avg = new Float32Array(10);
  let n = 0;
  for (const angle of VIEW_ANGLES)
    for (const scale of VIEW_SCALES)
      for (const [tx, ty] of VIEW_SHIFTS) {
        const p = classifyDigit(model, angle === 0 && scale === 1 && !tx && !ty ? x : warpDigit(x, angle, scale, tx, ty));
        for (let k = 0; k < 10; k++) avg[k] += p[k];
        n++;
      }
  for (let k = 0; k < 10; k++) avg[k] /= n;
  return avg;
}

// Ceo broj: { text (npr. "361,33"), confidence (0..1, najslabija cifra),
//   digits: [{ digit, prob, second }] — decimalni znak je { digit: ",", sep: true } }
export function readDigits(model, mask, w, h) {
  const { digits: parts, width } = splitDigits(mask, w, h);
  const classify = (d) => {
    const p = classifyDigitViews(model, toMnist(d, width));
    const order = [...p.keys()].sort((a, b) => p[b] - p[a]);
    return { digit: order[0], prob: p[order[0]], second: order[1] };
  };
  const bandH = Math.max(1, ...parts.filter((d) => !d.sep).map((d) => d.height));
  const digits = parts.flatMap((d) => {
    if (d.sep) return [{ digit: ",", prob: 1, sep: true }];
    const one = classify(d);
    // sirok deo moze biti dve cifre koje se dodiruju (npr. 44 sa spojenom preckom).
    // Podela se prihvata ako su obe polovine sigurnije od celine, ili ako je deo sirok
    // skoro kao visok (retko za jednu cifru) a obe polovine su same po sebi vrlo sigurne cifre.
    if (d.width >= 0.8 * bandH) {
      const halves = splitWide(d, width, bandH, 2);
      // na mestu reza dve cifre dodiruje jedan potez (npr. precka kod 44);
      // kroz sredinu jedne siroke cifre (npr. 5) prolazi vise poteza
      if (halves.length === 2 && halves.every((p) => p.width >= 0.2 * bandH) && strokesAtColumn(d, width, halves[1].x) <= 1) {
        const two = halves.map(classify);
        const weaker = Math.min(two[0].prob, two[1].prob);
        // 0.95: siroka 5 u probi je davala polovine od 85%, prava 44 od 97-99%
        if (weaker > one.prob || (d.width >= 0.9 * d.height && weaker >= 0.95)) return two;
      }
    }
    return [one];
  });
  const real = digits.filter((d) => !d.sep);
  return {
    text: digits.map((d) => d.digit).join(""),
    confidence: real.length ? Math.min(...real.map((d) => d.prob)) : 0,
    digits,
  };
}

// Maska iz extractDigits -> { digits: [delovi kao iz segmentDigits], width: sirina maske u kojoj su }
export function splitDigits(mask, w, h) {
  // 1) grubo: gde su cifre i zarez (tragovi van reda, tackice i mrlje otpadaju)
  const rough = segmentDigits(thicken(mask, w, h, 1), w, h);
  if (!rough.length) return { digits: [], width: w };
  const x1 = Math.min(...rough.map((g) => g.x));
  const y1 = Math.min(...rough.map((g) => g.y));
  const x2 = Math.max(...rough.map((g) => g.x + g.width));
  const y2 = Math.max(...rough.map((g) => g.y + g.height));
  // 2) samo cifre, uvek iste visine, pa podebljanje: tanka/bleda hemijska posle praga
  //    ostaje isprekidana (tackice), a podebljanje spaja potez isto za svaku sliku
  const s = scaleMaskBox(mask, w, { x: x1, y: y1, width: x2 - x1, height: y2 - y1 }, DIGIT_H, JOIN_RADIUS * 2);
  const joined = thicken(s.mask, s.width, s.height, JOIN_RADIUS);
  return { digits: segmentDigits(joined, s.width, s.height), width: s.width };
}
