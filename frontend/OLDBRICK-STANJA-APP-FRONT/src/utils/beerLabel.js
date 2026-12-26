// Naziv piva sa slike vage (task 032).
// - Papir sa stampanim nazivom (konobar ga stavlja na bure): beo, nezasicen pravougaonik pod bilo
//   kojim uglom. Nadje se, iz oblika se izmeri ugao, ispravi se u vodoravan polozaj i cita se
//   Tesseract-om u tom i u okrenutom (180) polozaju.
// Funkcije rade nad RGBA nizovima, bez DOM-a, da bi mogle da se testiraju.
import { connectedComponents } from "./digitReader.js";
import { adaptiveInkMask, toGray } from "./imagePrep.js";

const GRID = 4; // papir se trazi na svakom 4. pikselu: dovoljno za oblik, a 16x brze

function luminance(r, g, b) {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/**
 * Papiri (beli pravougaonici) na slici, najveci prvi.
 * Papir = nezasicen piksel (max - min < 45) svetliji od praga; prag je 90. percentil osvetljenosti
 * scene, ali bar 120 (scene su tamne, a papir je najsvetliji veliki deo slike; celik bureta je
 * tamniji i mrljav). Zadrzavaju se veliki, punjeni oblici; sitno (dugmad tastature, nalepnice) ne.
 * @returns {{ x, y, width, height, area, cx, cy, angle, length, thickness }[]} u pikselima slike;
 *   angle = ugao duze ose (radijani), length/thickness = duzina duze/krace ose
 */
export function findLabels(rgba, w, h) {
  const gw = Math.floor(w / GRID);
  const gh = Math.floor(h / GRID);
  const lum = new Float32Array(gw * gh);
  const flat = new Uint8Array(gw * gh);
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      const p = (y * GRID * w + x * GRID) * 4;
      const r = rgba[p], g = rgba[p + 1], b = rgba[p + 2];
      lum[y * gw + x] = luminance(r, g, b);
      flat[y * gw + x] = Math.max(r, g, b) - Math.min(r, g, b) < 45 ? 1 : 0;
    }
  }
  const sorted = Float32Array.from(lum).sort();
  const limit = Math.max(120, sorted[Math.floor(sorted.length * 0.9)]);
  const paper = new Uint8Array(gw * gh);
  for (let i = 0; i < paper.length; i++) if (flat[i] && lum[i] >= limit) paper[i] = 1;

  const minArea = (gw * gh) * 0.004;
  const out = [];
  for (const c of connectedComponents(closeGaps(paper, gw, gh), gw, gh)) {
    if (c.area < minArea) continue;
    const shape = principalAxes(c.pixels, gw);
    // ispunjenost pravougaonika duz glavnih osa: papir je pun (slova su rupe, ali ih closeGaps zatvori)
    const fill = c.area / Math.max(1, shape.length * shape.thickness);
    if (fill < 0.55 || shape.length / Math.max(1, shape.thickness) < 1.3) continue;
    out.push({
      x: c.x * GRID,
      y: c.y * GRID,
      width: c.width * GRID,
      height: c.height * GRID,
      area: c.area * GRID * GRID,
      cx: shape.cx * GRID,
      cy: shape.cy * GRID,
      angle: shape.angle,
      length: shape.length * GRID,
      thickness: shape.thickness * GRID,
    });
  }
  return out.sort((a, b) => b.area - a.area);
}

// Zatvori rupe od slova (tamna slova na papiru): sire se papir za 2 celije, pa skupi nazad
function closeGaps(mask, w, h, r = 2) {
  const grow = (src, value) => {
    const out = new Uint8Array(src.length);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let hit = !value;
        for (let dy = -r; dy <= r && hit !== value; dy++) {
          const yy = y + dy;
          if (yy < 0 || yy >= h) continue;
          for (let dx = -r; dx <= r; dx++) {
            const xx = x + dx;
            if (xx < 0 || xx >= w) continue;
            if (!!src[yy * w + xx] === value) {
              hit = value;
              break;
            }
          }
        }
        out[y * w + x] = hit ? 1 : 0;
      }
    }
    return out;
  };
  return grow(grow(mask, true), false);
}

// Teziste, ugao duze ose i duzine osa (iz kovarijanse, kao kod pravougaonika: duzina = sqrt(12*var))
export function principalAxes(pixels, w) {
  let sx = 0, sy = 0;
  for (const i of pixels) {
    sx += i % w;
    sy += Math.floor(i / w);
  }
  const n = pixels.length;
  const cx = sx / n;
  const cy = sy / n;
  let xx = 0, yy = 0, xy = 0;
  for (const i of pixels) {
    const dx = (i % w) - cx;
    const dy = Math.floor(i / w) - cy;
    xx += dx * dx;
    yy += dy * dy;
    xy += dx * dy;
  }
  xx /= n;
  yy /= n;
  xy /= n;
  const angle = 0.5 * Math.atan2(2 * xy, xx - yy);
  const common = Math.sqrt(((xx - yy) / 2) ** 2 + xy * xy);
  const major = (xx + yy) / 2 + common;
  const minor = Math.max(0, (xx + yy) / 2 - common);
  return { cx, cy, angle, length: Math.sqrt(12 * major), thickness: Math.sqrt(12 * minor) };
}

/**
 * Isecak papira ispravljen u vodoravan polozaj, kao sivi RGBA (za Tesseract).
 * flip = true: okrenuto za 180 (papir je mogao da bude naopako).
 * Visina isecka je `outH` px, sirina srazmerna papiru.
 */
export function straightenLabel(rgba, w, h, label, { flip = false, outH = 160, margin = 0.04 } = {}) {
  const len = label.length * (1 + margin);
  const thick = label.thickness * (1 + margin * 2);
  const scale = outH / thick;
  const outW = Math.max(1, Math.round(len * scale));
  const out = new Uint8ClampedArray(outW * outH * 4);
  const angle = label.angle + (flip ? Math.PI : 0);
  const ux = Math.cos(angle), uy = Math.sin(angle); // duz papira
  const vx = -uy, vy = ux; // preko papira
  for (let oy = 0; oy < outH; oy++) {
    for (let ox = 0; ox < outW; ox++) {
      const a = (ox - outW / 2) / scale;
      const b = (oy - outH / 2) / scale;
      const sx = label.cx + a * ux + b * vx;
      const sy = label.cy + a * uy + b * vy;
      const v = sampleGray(rgba, w, h, sx, sy);
      const p = (oy * outW + ox) * 4;
      out[p] = out[p + 1] = out[p + 2] = v;
      out[p + 3] = 255;
    }
  }
  return { data: out, width: outW, height: outH };
}

function sampleGray(rgba, w, h, x, y) {
  if (x < 0 || y < 0 || x > w - 1 || y > h - 1) return 255;
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1);
  const fx = x - x0, fy = y - y0;
  const g = (xx, yy) => {
    const p = (yy * w + xx) * 4;
    return luminance(rgba[p], rgba[p + 1], rgba[p + 2]);
  };
  return Math.round(
    g(x0, y0) * (1 - fx) * (1 - fy) + g(x1, y0) * fx * (1 - fy) + g(x0, y1) * (1 - fx) * fy + g(x1, y1) * fx * fy,
  );
}

// ---------- Redovi stampanog teksta pod bilo kojim uglom ----------
//
// Papir u sirovim pikselima nije svetliji od celika bureta (ekspozicija je za jarki displej), pa se
// ne trazi papir nego slova: tamni, ostri delovi slicne velicine, jedan pored drugog. Grupa takvih
// delova je natpis; iz rasporeda njenih piksela (glavne ose) dobija se ugao reda.

const LETTER_MIN = 12; // px, manja slova Tesseract ionako ne cita sa ovakvih slika
const LETTER_MAX = 170;

function letterLike(c, w, h) {
  const size = Math.max(c.width, c.height);
  if (size < LETTER_MIN || size > LETTER_MAX) return false;
  if (c.x === 0 || c.y === 0 || c.x + c.width >= w || c.y + c.height >= h) return false;
  const fill = c.area / (c.width * c.height);
  return fill > 0.1 && fill < 0.9;
}

/**
 * Natpisi (grupe slova) na slici, najveci prvi.
 * @returns {{ cx, cy, angle, length, thickness, letters, x, y, width, height }[]}
 */
export function findTextLines(rgba, w, h, { maxLines = 4, exclude = [] } = {}) {
  const gray = toGray(rgba);
  const ink = adaptiveInkMask(gray, w, h, 20, 0.25);
  const outside = (c) =>
    !exclude.some((r) => c.x < r.x + r.width && c.x + c.width > r.x && c.y < r.y + r.height && c.y + c.height > r.y);
  const letters = connectedComponents(ink, w, h).filter((c) => letterLike(c, w, h) && outside(c));
  for (const c of letters) {
    c.size = Math.max(c.width, c.height);
    c.mx = c.x + c.width / 2;
    c.my = c.y + c.height / 2;
  }
  // spajanje: slicna velicina i blizu (razmak centara do 1.3 vece velicine)
  const parent = letters.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const order = letters.map((_, i) => i).sort((a, b) => letters[a].mx - letters[b].mx);
  for (let oi = 0; oi < order.length; oi++) {
    const a = letters[order[oi]];
    for (let oj = oi + 1; oj < order.length; oj++) {
      const b = letters[order[oj]];
      const reach = 1.3 * Math.max(a.size, b.size);
      if (b.mx - a.mx > reach) break;
      if (Math.abs(b.my - a.my) > reach) continue;
      const ratio = Math.max(a.size, b.size) / Math.min(a.size, b.size);
      if (ratio > 1.8) continue;
      if (Math.hypot(b.mx - a.mx, b.my - a.my) > reach) continue;
      parent[find(order[oi])] = find(order[oj]);
    }
  }
  const groups = new Map();
  letters.forEach((c, i) => {
    const r = find(i);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(c);
  });
  const lines = [];
  for (const members of groups.values()) {
    if (members.length < 3) continue;
    const pixels = members.flatMap((c) => c.pixels);
    const axes = principalAxes(pixels, w);
    const x = Math.min(...members.map((c) => c.x));
    const y = Math.min(...members.map((c) => c.y));
    lines.push({
      ...axes,
      letters: members.length,
      letterSize: members.map((c) => c.size).sort((a, b) => a - b)[Math.floor(members.length / 2)],
      x,
      y,
      width: Math.max(...members.map((c) => c.x + c.width)) - x,
      height: Math.max(...members.map((c) => c.y + c.height)) - y,
    });
  }
  return lines.sort((a, b) => b.letters * b.letterSize - a.letters * a.letterSize).slice(0, maxLines);
}

// Vaga (displeji + tastatura) nije natpis piva: unija displeja prosirena za 1.5 svoje vece strane
// (tastatura je pored displeja i siroka je kao oni; natpis na buretu je dalje)
export function scalePanel(displays, w, h) {
  if (!displays.length) return null;
  const x0 = Math.min(...displays.map((d) => d.x));
  const y0 = Math.min(...displays.map((d) => d.y));
  const x1 = Math.max(...displays.map((d) => d.x + d.width));
  const y1 = Math.max(...displays.map((d) => d.y + d.height));
  const grow = 1.5 * Math.max(x1 - x0, y1 - y0);
  const x = Math.max(0, x0 - grow);
  const y = Math.max(0, y0 - grow);
  return { x, y, width: Math.min(w, x1 + grow) - x, height: Math.min(h, y1 + grow) - y };
}

// Isecak (sivi RGBA) -> crno-belo za Tesseract. Lokalni prag (Bradley), jer je papir sa senkom:
// jedan prag za ceo isecak (Otsu) stopi tamni ugao sa slovima. Crna slova na belom.
export function binarize(img) {
  const n = img.width * img.height;
  const gray = new Uint8Array(n);
  for (let i = 0; i < n; i++) gray[i] = img.data[i * 4];
  const radius = Math.max(8, Math.round(img.height / 5));
  const ink = adaptiveInkMask(gray, img.width, img.height, radius, 0.18);
  const out = new Uint8ClampedArray(img.data.length);
  for (let i = 0; i < n; i++) {
    const v = ink[i] ? 0 : 255;
    out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = v;
    out[i * 4 + 3] = 255;
  }
  return { data: out, width: img.width, height: img.height };
}

// ---------- Privezak Stara cigla: boja umesto teksta ----------
//
// Stara cigla ima originalne priveske sa stilizovanim fontom koji OCR retko procita:
// - IPA: zuto-crni privezak = velika puna zuta oblast (na slikama 4.0-4.4% slike);
// - svetla: beli privezak sa tankim zutim rubom = veliki zuti "prsten" (okvir velik, popunjenost ~8%).
// Zuti plasticni poklopci na buretu i delovi vage su manji od 1% slike.

export function isTagYellow(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max < 50 || max === min) return false;
  const sat = (max - min) / max;
  if (sat < 0.45) return false;
  let hue;
  if (max === r) hue = 60 * (((g - b) / (max - min)) % 6);
  else if (max === g) hue = 60 * ((b - r) / (max - min) + 2);
  else hue = 60 * ((r - g) / (max - min) + 4);
  if (hue < 0) hue += 360;
  return hue >= 38 && hue <= 68;
}

const IPA_MIN_SHARE = 0.018; // puna zuta oblast: deo slike
const RING_MIN_BOX = 0.03; // zuti rub: okvir kao deo slike ...
const RING_MAX_FILL = 0.2; // ... a popunjen malo

/**
 * @returns {{ kind: "ipa" | "svetla", box, share, fill } | null}
 */
export function findStaraCiglaTag(rgba, w, h, { exclude = [] } = {}) {
  const gw = Math.floor(w / GRID);
  const gh = Math.floor(h / GRID);
  const yellow = new Uint8Array(gw * gh);
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      const p = (y * GRID * w + x * GRID) * 4;
      if (isTagYellow(rgba[p], rgba[p + 1], rgba[p + 2])) yellow[y * gw + x] = 1;
    }
  }
  const total = gw * gh;
  let best = null;
  for (const c of connectedComponents(yellow, gw, gh)) {
    const box = { x: c.x * GRID, y: c.y * GRID, width: c.width * GRID, height: c.height * GRID };
    const inside = exclude.some(
      (r) => box.x >= r.x && box.y >= r.y && box.x + box.width <= r.x + r.width && box.y + box.height <= r.y + r.height,
    );
    if (inside) continue;
    const share = c.area / total;
    const boxShare = (c.width * c.height) / total;
    const fill = c.area / (c.width * c.height);
    const aspect = Math.max(c.width, c.height) / Math.max(1, Math.min(c.width, c.height));
    if (aspect > 3) continue; // traka (ivica vage), ne privezak
    let kind = null;
    if (share >= IPA_MIN_SHARE && fill >= 0.35) kind = "ipa";
    else if (boxShare >= RING_MIN_BOX && fill <= RING_MAX_FILL) kind = "svetla";
    if (!kind) continue;
    const found = { kind, box, share, fill };
    if (!best || (found.kind === "ipa" && best.kind !== "ipa") || (found.kind === best.kind && share > best.share)) best = found;
  }
  return best;
}

/**
 * Tekst (matchPrintedLabel) + privezak Stara cigla -> konacan predlog, isti oblik kao matchBeer.
 * - zuti IPA privezak: Stara cigla IPA, sigurno (bez obzira na tekst; tekst sa priveska je los);
 * - beli privezak sa zutim rubom: Stara cigla svetla prva u ponudi, ali konobar potvrdjuje
 *   (videno na jednoj slici) — osim ako i tekst kaze "stara cigla".
 */
export function combineBeerEvidence(textMatch, tag, beers) {
  if (!tag) return { ...textMatch, tag: null };
  const name = (b) => b.nazivPiva.toLowerCase();
  const cigla = beers.filter((b) => name(b).includes("cigla"));
  const ipa = cigla.find((b) => name(b).includes("ipa"));
  const svetla = cigla.find((b) => name(b).includes("svetl"));
  const target = tag.kind === "ipa" ? ipa : svetla;
  if (!target) return { ...textMatch, tag: tag.kind };
  const rest = textMatch.candidates.filter((c) => c.beer.id !== target.id);
  const textScore = (textMatch.candidates.find((c) => c.beer.id === target.id) || {}).score || 0;
  const brandInText = cigla.some((b) => ((textMatch.candidates.find((c) => c.beer.id === b.id) || {}).score || 0) >= 0.25);
  const sure = tag.kind === "ipa" || brandInText;
  const candidates = [{ beer: target, score: Math.max(textScore, sure ? 0.9 : 0.6) }, ...rest].slice(
    0,
    textMatch.candidates.length || 3,
  );
  return { best: sure ? target : null, candidates, tag: tag.kind };
}
