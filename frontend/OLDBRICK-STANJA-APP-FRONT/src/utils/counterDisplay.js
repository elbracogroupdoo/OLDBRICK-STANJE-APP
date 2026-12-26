// Brojac piva (task 036): uredjaj "Cooler Manager" sa nalepnicom (bar-kod, "SN: CM71101717") i crnim
// OLED displejem sa belim tekstom:
//   L1: 6158,30   L5: 0.00
//   L2: 692,17    L6: 0.00
//   L3: 0.00      L7: 0.00
//   L4: 0.00      L8: 0.00
//   BR: 866826043530122
// Ovde: pronalazenje OLED-a i nalepnice na slici, isecci za Tesseract i tumacenje procitanog teksta.
// Cifre na OLED-u jos nisu pouzdane (oreol u kameri: 5 se cita kao 6), pa je vrednost uvek za proveru.
// Funkcije rade nad RGBA nizovima, bez DOM-a, da bi mogle da se testiraju.
import { connectedComponents } from "./digitReader.js";

// Koje pivo je na kojoj liniji kog uredjaja (vlasnik, 2026-12-24). tap = tocilica tog piva u dnevnom
// unosu (kesa sa vise tocilica, npr. Tuborg). Za sada u kodu; kasnije moze u bazu.
export const COUNTER_LINES = {
  CM71101717: { L1: { beer: "Haineken", tap: 1 } },
  CM31102390: { L1: { beer: "Tuborg", tap: 1 }, L3: { beer: "Tuborg", tap: 2 } },
};

// Pragovi za OLED: OLED koji "cveta" (crna podloga, oreol) trazi visok prag, a displej sa sivom
// podlogom i tankim znakovima nizi. Cita se na vise pragova i uzima citanje sa najvise linija.
export function oledThresholds(rgba, w, h, oled) {
  const auto = oledImage(rgba, w, h, oled, { targetH: 40 }).threshold;
  return [...new Set([Math.round(auto), 205, 175].map((t) => Math.min(t, Math.round(auto))))];
}

// Bolje od dva citanja OLED-a: vise procitanih linija, pa veca sigurnost Tesseract-a
export function betterCounterRead(a, b) {
  if (!a) return b;
  if (!b) return a;
  const na = Object.keys(a.lines).length;
  const nb = Object.keys(b.lines).length;
  if (nb !== na) return nb > na ? b : a;
  return (b.confidence || 0) > (a.confidence || 0) ? b : a;
}

const GRID = 2;

function luminance(r, g, b) {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/**
 * OLED displej: grupa sitnih svetlih znakova na tamnom. Nalepnica je velika svetla povrsina (nije
 * "znak"), a krupan natpis na kucistu ("COOLER MANAGEMENT") ima manje znakova u jednom redu.
 * Bira se grupa sa najvise redova znakova, pa sa najvise znakova.
 * @returns {{ x, y, width, height, chars, rows } | null}
 */
export function findOled(rgba, w, h) {
  const gw = Math.floor(w / GRID);
  const gh = Math.floor(h / GRID);
  const bright = new Uint8Array(gw * gh);
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      const p = (y * GRID * w + x * GRID) * 4;
      if (luminance(rgba[p], rgba[p + 1], rgba[p + 2]) >= 200) bright[y * gw + x] = 1;
    }
  }
  const minSize = Math.max(3, Math.round(Math.min(w, h) * 0.004 / GRID));
  const maxSize = Math.round(Math.min(w, h) * 0.09 / GRID);
  const chars = connectedComponents(bright, gw, gh).filter((c) => {
    const size = Math.max(c.width, c.height);
    const fill = c.area / (c.width * c.height);
    return size >= minSize && size <= maxSize && c.height <= maxSize * 0.7 && fill > 0.15;
  });
  for (const c of chars) {
    c.mx = c.x + c.width / 2;
    c.my = c.y + c.height / 2;
  }
  // grupe: znakovi blizu jedan drugom (razmak do 2 visine znaka) i slicne visine
  const parent = chars.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < chars.length; i++) {
    for (let j = i + 1; j < chars.length; j++) {
      const a = chars[i], b = chars[j];
      const hMax = Math.max(a.height, b.height);
      if (hMax / Math.min(a.height, b.height) > 2) continue;
      const gapX = Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.width, b.x + b.width));
      const gapY = Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.height, b.y + b.height));
      if (gapX <= hMax * 2 && gapY <= hMax * 0.8) parent[find(i)] = find(j);
    }
  }
  const groups = new Map();
  chars.forEach((c, i) => {
    const r = find(i);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(c);
  });
  let best = null;
  for (const members of groups.values()) {
    if (members.length < 4) continue;
    const rows = countRows(members);
    if (!best || rows > best.rows || (rows === best.rows && members.length > best.chars)) {
      const x = Math.min(...members.map((c) => c.x));
      const y = Math.min(...members.map((c) => c.y));
      best = {
        x: x * GRID,
        y: y * GRID,
        width: (Math.max(...members.map((c) => c.x + c.width)) - x) * GRID,
        height: (Math.max(...members.map((c) => c.y + c.height)) - y) * GRID,
        chars: members.length,
        rows,
      };
    }
  }
  return best && best.rows >= 2 ? best : null;
}

// Broj redova teksta: centri znakova grupisani po visini
function countRows(members) {
  const ys = members.map((c) => c.my).sort((a, b) => a - b);
  const hMed = members.map((c) => c.height).sort((a, b) => a - b)[Math.floor(members.length / 2)];
  let rows = 1;
  for (let i = 1; i < ys.length; i++) if (ys[i] - ys[i - 1] > hMed * 0.6) rows++;
  return rows;
}

/**
 * Isecak OLED-a za Tesseract: uvecan, crni znakovi na belom. Prag je visok (samo jezgro znaka),
 * jer OLED u kameri "cveta" i na niskom pragu se znakovi slepe.
 */
export function oledImage(rgba, w, h, oled, { targetH = 330, threshold: fixed } = {}) {
  const pad = Math.round(oled.height * 0.08);
  const x0 = Math.max(0, oled.x - pad);
  const y0 = Math.max(0, oled.y - pad);
  const cw = Math.min(w, oled.x + oled.width + pad) - x0;
  const ch = Math.min(h, oled.y + oled.height + pad) - y0;
  const scale = targetH / ch;
  const ow = Math.round(cw * scale);
  const oh = Math.round(ch * scale);
  const lum = (x, y) => {
    const p = (Math.min(h - 1, y) * w + Math.min(w - 1, x)) * 4;
    return luminance(rgba[p], rgba[p + 1], rgba[p + 2]);
  };
  // prag: 90% osvetljenosti najsvetlijih znakova (99.5. percentil isecka), ali bar 180
  const values = [];
  for (let y = y0; y < y0 + ch; y += 2) for (let x = x0; x < x0 + cw; x += 2) values.push(lum(x, y));
  values.sort((a, b) => a - b);
  const threshold = fixed ?? Math.max(180, values[Math.floor(values.length * 0.995)] * 0.9);
  const data = new Uint8ClampedArray(ow * oh * 4);
  for (let y = 0; y < oh; y++) {
    for (let x = 0; x < ow; x++) {
      const fx = x0 + x / scale, fy = y0 + y / scale;
      const ix = Math.floor(fx), iy = Math.floor(fy), ax = fx - ix, ay = fy - iy;
      const v =
        lum(ix, iy) * (1 - ax) * (1 - ay) + lum(ix + 1, iy) * ax * (1 - ay) + lum(ix, iy + 1) * (1 - ax) * ay + lum(ix + 1, iy + 1) * ax * ay;
      const o = v > threshold ? 0 : 255;
      data[(y * ow + x) * 4] = data[(y * ow + x) * 4 + 1] = data[(y * ow + x) * 4 + 2] = o;
      data[(y * ow + x) * 4 + 3] = 255;
    }
  }
  return { data, width: ow, height: oh, threshold };
}

/**
 * Deo slike iznad OLED-a, gde je nalepnica sa serijskim brojem (tamna slova na belom), kao sivo.
 */
export function labelImage(rgba, w, h, oled, { targetH = 260 } = {}) {
  const x0 = Math.max(0, Math.round(oled.x - oled.width * 0.6));
  const x1 = Math.min(w, Math.round(oled.x + oled.width * 1.6));
  const y0 = Math.max(0, Math.round(oled.y - oled.height * 1.7));
  const y1 = Math.max(y0 + 1, oled.y);
  const scale = Math.min(2, targetH / (y1 - y0));
  const ow = Math.round((x1 - x0) * scale);
  const oh = Math.round((y1 - y0) * scale);
  const data = new Uint8ClampedArray(ow * oh * 4);
  for (let y = 0; y < oh; y++) {
    for (let x = 0; x < ow; x++) {
      const sx = Math.min(w - 1, x0 + Math.floor(x / scale));
      const sy = Math.min(h - 1, y0 + Math.floor(y / scale));
      const p = (sy * w + sx) * 4;
      const v = luminance(rgba[p], rgba[p + 1], rgba[p + 2]);
      data[(y * ow + x) * 4] = data[(y * ow + x) * 4 + 1] = data[(y * ow + x) * 4 + 2] = v;
      data[(y * ow + x) * 4 + 3] = 255;
    }
  }
  return { data, width: ow, height: oh };
}

// ---------- Tumacenje procitanog teksta ----------

const VALUE = /\d{1,6}[.,]\d{2}(?!\d)/g;

/**
 * OCR tekst OLED-a -> vrednosti po linijama, po POLOZAJU: red i = L(i+1) levo i L(i+5) desno.
 * Oznake ("L1", "Li", "12", "LS") se ne citaju, jer ih OCR cesto pogresi. Red "BR:" (dug broj bez
 * decimala) se preskace. Vrednost: broj sa tackom kao decimalnim znakom.
 * @returns {{ lines: { [name]: number }, rows: string[] }}
 */
export function parseCounterText(text) {
  const rows = String(text || "")
    .split(/\r?\n/)
    .map((r) => r.trim())
    .filter((r) => r && !/^\W*B\s*R\b/i.test(r));
  const lines = {};
  let row = 0;
  for (const r of rows) {
    const values = r.match(VALUE);
    if (!values) continue;
    if (row >= 4) break;
    const [left, right] = values;
    lines[`L${row + 1}`] = Number(left.replace(",", "."));
    if (right) lines[`L${row + 5}`] = Number(right.replace(",", "."));
    row++;
  }
  return { lines, rows };
}

/** Serijski broj uredjaja iz OCR teksta nalepnice ("SN: CM71101717") ili bar-koda. */
export function parseSerial(text) {
  const s = String(text || "").toUpperCase().replace(/[^A-Z0-9:\s]/g, " ");
  const known = Object.keys(COUNTER_LINES).find((sn) => s.replace(/\s/g, "").includes(sn));
  if (known) return known;
  const m = s.match(/\bCM\s*([0-9OIL]{6,10})/);
  if (!m) return null;
  // OCR zamene u ciframa serijskog broja: O -> 0, I/L -> 1
  return "CM" + m[1].replace(/O/g, "0").replace(/[IL]/g, "1");
}

/**
 * Uredjaj + procitane linije -> pivo, tocilica i vrednost za svaku liniju tog uredjaja.
 * beers: aktivna piva ({ id, nazivPiva }); trazi se po nazivu iz COUNTER_LINES.
 * @returns {{ serial, readings: [{ line, beer, beerName, tap, value }] } | null} (null: nepoznat uredjaj)
 */
export function counterReading(serial, lines, beers) {
  const map = serial && COUNTER_LINES[serial];
  if (!map) return null;
  const norm = (s) => String(s).toLowerCase().trim();
  const readings = Object.entries(map).map(([line, { beer: beerName, tap }]) => ({
    line,
    beerName,
    beer: beers.find((b) => norm(b.nazivPiva) === norm(beerName)) || null,
    tap,
    value: lines[line] ?? null,
  }));
  return { serial, readings };
}
