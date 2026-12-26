// Vaga za kafu (task 039): sivi LCD bez pozadinskog svetla, crne 7-segmentne cifre, grami
// ("Max 5000g e=1g"), bez decimala. Displej je tamniji od celika oko njega i slabog kontrasta
// (cifra ~56, podloga ~86), pa se ne trazi displej nego sam red krupnih cifara:
//   lokalni prag -> spojeni segmenti -> red od 2+ slicnih "cifara" -> isti citac segmenata kao
//   zelena vaga (scaleDisplay.readDisplayDigits, bez decimala).
// Konobari slikaju i polozeno, pa se probaju sva 4 polozaja; "Max 5000g" sluzi kao provera.
// Funkcije rade nad RGBA nizovima, bez DOM-a, da bi mogle da se testiraju.
import { connectedComponents } from "./digitReader.js";
import { dropEdgeAndSpecks, estimateShear, readDisplayDigits, rotate90, unshear, UNSURE_CAP } from "./scaleDisplay.js";

export const COFFEE_MAX_G = 5000;
const WORK_SIDE = 800; // red cifara se trazi na smanjenoj slici

function luminance(r, g, b) {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

// RGBA -> siva slika smanjena na najvise maxSide (prosek blokova)
export function grayDown(rgba, w, h, maxSide = WORK_SIDE) {
  const f = Math.max(1, Math.ceil(Math.max(w, h) / maxSide));
  const gw = Math.floor(w / f);
  const gh = Math.floor(h / f);
  const g = new Float32Array(gw * gh);
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      let sum = 0;
      for (let dy = 0; dy < f; dy++) {
        for (let dx = 0; dx < f; dx++) {
          const p = ((y * f + dy) * w + x * f + dx) * 4;
          sum += luminance(rgba[p], rgba[p + 1], rgba[p + 2]);
        }
      }
      g[y * gw + x] = sum / (f * f);
    }
  }
  return { g, w: gw, h: gh, f };
}

// Bradley: piksel je "tinta" kad je za t tamniji od proseka okoline (integralna slika)
export function localDark(g, w, h, win, t) {
  const ii = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += g[y * w + x];
      ii[(y + 1) * (w + 1) + x + 1] = ii[y * (w + 1) + x + 1] + row;
    }
  }
  const r = Math.max(1, Math.floor(win / 2));
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
      const sum = ii[y1 * (w + 1) + x1] - ii[y0 * (w + 1) + x1] - ii[y1 * (w + 1) + x0] + ii[y0 * (w + 1) + x0];
      const mean = sum / ((x1 - x0) * (y1 - y0));
      if (g[y * w + x] < mean * (1 - t)) out[y * w + x] = 1;
    }
  }
  return out;
}

// Prosirenje maske (kvadrat poluprecnika r): spaja segmente iste cifre
function dilate(mask, w, h, r) {
  const tmp = new Uint8Array(mask.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!mask[y * w + x]) continue;
      for (let dx = -r; dx <= r; dx++) {
        const nx = x + dx;
        if (nx >= 0 && nx < w) tmp[y * w + nx] = 1;
      }
    }
  }
  const out = new Uint8Array(mask.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!tmp[y * w + x]) continue;
      for (let dy = -r; dy <= r; dy++) {
        const ny = y + dy;
        if (ny >= 0 && ny < h) out[ny * w + x] = 1;
      }
    }
  }
  return out;
}

/**
 * Red krupnih cifara na (uspravnoj) slici: 2+ mrlje slicne visine, uspravne, poravnate po
 * visini i blizu jedna drugoj. Bira se red sa najvise cifara, pa sa najvecim ciframa.
 * @returns {{ x, y, width, height, digitH, count } | null} u koordinatama originalne slike
 */
// Okvir lokalnog praga mora biti manji od displeja (inace je ceo LCD "tinta" jer je tamniji od
// celika), a veci od debljine segmenta. Velicina displeja na slici nije poznata, pa se probaju tri.
const WINDOWS = [16, 8, 4]; // minSide / n

/**
 * Mesta gde bi mogle biti cifre, u koordinatama originalne slike:
 * - "okvir": tamni (zaobljeni) pravougaonik oko LCD-a, sirok, supalj (cifre se cesto dodiruju sa
 *   okvirom, pa je okvir + cifre jedna mrlja); cita se unutrasnjost;
 * - "red": 2+ odvojene mrlje slicne visine jedna do druge (displej bez vidljivog okvira).
 * @returns {{ kind, x, y, width, height }[]}
 */
export function findCandidates(rgba, w, h) {
  const small = grayDown(rgba, w, h);
  const minSide = Math.min(small.w, small.h);
  const f = small.f;
  const out = [];
  for (const n of WINDOWS) {
    // okvir na maski bez prosirenja (prosirenje ga spoji sa sumom oko displeja); red na prosirenoj
    const mask = localDark(small.g, small.w, small.h, Math.round(minSide / n), 0.1);
    for (const c of connectedComponents(mask, small.w, small.h)) {
      const aspect = c.width / c.height;
      const fill = c.area / (c.width * c.height);
      if (c.height < minSide * 0.06 || c.width > small.w * 0.9 || aspect < 1.6 || aspect > 5 || fill < 0.12 || fill > 0.6) continue;
      if (!isHollow(mask, small.w, c)) continue;
      // unutrasnjost: bez debljine okvira (~10% visine)
      const ix = Math.round(c.height * 0.1), iy = Math.round(c.height * 0.12);
      out.push({ kind: "okvir", x: (c.x + ix) * f, y: (c.y + iy) * f, width: (c.width - 2 * ix) * f, height: (c.height - 2 * iy) * f });
    }
    const row = bestRow(connectedComponents(dilate(mask, small.w, small.h, 1), small.w, small.h), minSide);
    if (row) {
      const x0 = Math.min(...row.map((c) => c.x)), y0 = Math.min(...row.map((c) => c.y));
      const x1 = Math.max(...row.map((c) => c.x + c.width)), y1 = Math.max(...row.map((c) => c.y + c.height));
      const dh = y1 - y0;
      out.push({
        kind: "red",
        x: Math.max(0, x0 - dh * 0.25) * f,
        y: Math.max(0, y0 - dh * 0.12) * f,
        width: Math.min(small.w - x0, x1 - x0 + dh * 0.5) * f,
        height: Math.min(small.h - y0, dh * 1.24) * f,
      });
    }
  }
  return out.map((r) => ({
    ...r,
    x: Math.round(r.x),
    y: Math.round(r.y),
    width: Math.round(Math.min(r.width, w - r.x)),
    height: Math.round(Math.min(r.height, h - r.y)),
  }));
}

// Supalj pravougaonik: srednji red ima tintu uz obe ivice, a u sredini manje od polovine
function isHollow(mask, w, c) {
  const y = Math.round(c.y + c.height / 2);
  const edge = Math.max(2, Math.round(c.width * 0.08));
  let left = 0, right = 0, mid = 0;
  for (let x = c.x; x < c.x + c.width; x++) {
    const v = mask[y * w + x];
    if (x < c.x + edge) left += v;
    else if (x >= c.x + c.width - edge) right += v;
    else mid += v;
  }
  return left > 0 && right > 0 && mid < (c.width - 2 * edge) * 0.6;
}

// Red cifara: 2+ uspravne mrlje slicne visine, poravnate i blizu; najvise mrlja, pa najvece
function bestRow(comps, minSide) {
  const blobs = comps.filter((c) => {
    const aspect = c.width / c.height;
    const fill = c.area / (c.width * c.height);
    return c.height >= minSide * 0.04 && c.height <= minSide * 0.5 && aspect >= 0.15 && aspect <= 0.95 && fill >= 0.2 && fill <= 0.85;
  });
  blobs.sort((a, b) => a.x - b.x);
  let best = null;
  const used = new Set();
  for (let i = 0; i < blobs.length; i++) {
    if (used.has(i)) continue;
    const row = [blobs[i]];
    let last = blobs[i];
    for (let j = i + 1; j < blobs.length; j++) {
      const b = blobs[j];
      const hRef = Math.max(last.height, b.height);
      const similar = hRef / Math.min(last.height, b.height) <= 1.3;
      const aligned = Math.abs(b.y + b.height / 2 - (last.y + last.height / 2)) <= hRef * 0.2;
      const gap = b.x - (last.x + last.width);
      if (similar && aligned && gap >= -hRef * 0.05 && gap <= hRef * 0.6) {
        row.push(b);
        used.add(j);
        last = b;
      }
    }
    if (row.length < 2) continue;
    const digitH = Math.max(...row.map((c) => c.height));
    if (!best || row.length > best.length || (row.length === best.length && digitH > best.digitH)) {
      best = row;
      best.digitH = digitH;
    }
  }
  return best;
}

/**
 * Isecak -> maska i tamnoca (0..1) prema podlozi displeja.
 * Podloga = svetliji deo isecka (75. percentil), cifra = najtamniji (3.); prag je na sredini.
 */
export function regionMask(rgba, w, rect) {
  const { x: x0, y: y0, width: cw, height: ch } = rect;
  const lum = new Float32Array(cw * ch);
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const p = ((y0 + y) * w + x0 + x) * 4;
      lum[y * cw + x] = luminance(rgba[p], rgba[p + 1], rgba[p + 2]);
    }
  }
  const sorted = Float32Array.from(lum).sort();
  const bg = sorted[Math.floor(sorted.length * 0.75)];
  const ink = sorted[Math.floor(sorted.length * 0.03)];
  const span = Math.max(1, bg - ink);
  const mask = new Uint8Array(cw * ch);
  const dark = new Float32Array(cw * ch);
  for (let i = 0; i < lum.length; i++) {
    const d = Math.max(0, Math.min(1, (bg - lum[i]) / span));
    dark[i] = d;
    if (d >= 0.5) mask[i] = 1;
  }
  return { mask, dark, width: cw, height: ch, contrast: span };
}

// Ostatak okvira uz levu ivicu isecka (procena debljine okvira nije tacna) bi bio procitan kao
// lazna prva "cifra" (u probi: 1244 -> "21244", nesigurno). Cifre ovog displeja ne dodiruju levu
// ivicu unutrasnjosti (levo su strelica i prazan prostor), pa se uklanja sve sto je dodiruje.
function dropLeftEdge(mask, w, h) {
  const out = new Uint8Array(mask);
  for (const c of connectedComponents(mask, w, h)) {
    if (c.x <= 1) for (const i of c.pixels) out[i] = 0;
  }
  return out;
}

function readRegion(rgba, w, rect) {
  if (rect.width < 16 || rect.height < 10) return null;
  const r = regionMask(rgba, w, rect);
  const cleaned = dropLeftEdge(dropEdgeAndSpecks(r.mask, r.width, r.height, Math.max(4, Math.round(r.height * 0.02))), r.width, r.height);
  const shear = estimateShear(cleaned, r.width, r.height);
  const straight = unshear(cleaned, r.width, r.height, shear);
  // Segmenti se citaju iz maske, ne iz tamnoce: na ovom LCD-u se ugaseni segmenti naziru (u probi
  // ugasen "b" kod 6 je imao tamnocu 0.31), pa bi 6 bila procitana kao 8.
  const read = readDisplayDigits(straight.mask, straight.width, straight.height, straight.mask, {
    integer: true,
    pitchRatio: [0.45, 0.8],
  });
  return { region: rect, shear, clean: straight, contrast: r.contrast, ...read };
}

function readUpright(rgba, w, h) {
  let best = null;
  for (const rect of findCandidates(rgba, w, h)) {
    const read = readRegion(rgba, w, rect);
    const r = read && { ...read, kind: rect.kind };
    const s = score(r);
    if (s > (best ? best.s : -1)) best = { s, read: r };
  }
  return best ? best.read : null;
}

// Okret za 180 stepeni
function rotate180(rgba) {
  const out = new Uint8Array(rgba.length);
  const n = rgba.length / 4;
  for (let i = 0; i < n; i++) out.set(rgba.subarray(i * 4, i * 4 + 4), (n - 1 - i) * 4);
  return out;
}

// Ocena citanja: sigurnost, bez problema, broj u opsegu vage, bez vodece nule. Prednost imaju
// citanje unutar okvira LCD-a i duzi broj (naopaka slika ili mrlja na celiku daju 1-2 "cifre";
// u probi: tacno 1605 = 2.1, naopako "38" = 1.44).
function score(r) {
  if (!r || !r.text || r.value == null) return -1;
  let s = r.confidence + (r.problems.length ? 0 : 0.5) + Math.min(r.digits.length, 4) * 0.1 + (r.kind === "okvir" ? 0.2 : 0);
  if (r.value > COFFEE_MAX_G) s -= 2;
  if (r.digits.length === 1) s -= 0.3; // posuda mlina je sama teza od 9 g; jedna "cifra" je obicno mrlja
  if (r.text.length > 1 && r.text[0] === "0") s -= 1;
  if (r.digits.some((d) => d.digit === "?")) s -= 1;
  return s;
}

/**
 * Cela slika -> grami sa vage za kafu. Probaju se 4 polozaja (0, 90, -90, 180) i uzima najbolje
 * citanje. Iznad "Max 5000g" je sigurno pogresno (npr. 1605 naopako = "5091"), pa sigurnost pada.
 * @returns {null | { text, value, digits, confidence, problems, rotated, row }}
 */
export function readCoffeeScale(rgba, w, h) {
  const views = [
    { rotated: 0, make: () => [rgba, w, h] },
    { rotated: 90, make: () => [rotate90(rgba, w, h, 1), h, w] },
    { rotated: -90, make: () => [rotate90(rgba, w, h, -1), h, w] },
    { rotated: 180, make: () => [rotate180(rgba), w, h] },
  ];
  let best = null;
  const tried = [];
  for (const v of views) {
    const r = readUpright(...v.make());
    const s = score(r);
    tried.push({ rotated: v.rotated, text: r ? r.text : null, score: Math.round(s * 100) / 100 });
    if (s > (best ? best.s : -1)) best = { s, read: { ...r, rotated: v.rotated } };
  }
  if (!best) return null;
  const read = { ...best.read, views: tried };
  if (read.value > COFFEE_MAX_G) {
    read.problems = [...read.problems, "preko 5000 g"];
    read.confidence = Math.min(read.confidence, UNSURE_CAP);
  }
  return read;
}
