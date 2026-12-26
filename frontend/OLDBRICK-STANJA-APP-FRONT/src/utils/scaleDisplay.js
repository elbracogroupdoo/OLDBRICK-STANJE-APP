// Citanje displeja vage (task 032): zeleno pozadinsko svetlo, tamne 7-segmentne cifre.
// Vaga DY-F1 ima tri displeja jedan ispod drugog (WEIGHT, UNIT PRICE, TOTAL PRICE); tezina je gornji.
// Nema modela: svaka cifra je kombinacija 7 segmenata, pa se samo proveri koji su tamni.
// Funkcije rade nad RGBA nizovima, bez DOM-a, da bi mogle da se testiraju.
import { connectedComponents } from "./digitReader.js";

// ---------- 1) Zeleni displeji ----------

const GRID = 2; // displej se trazi na svakom drugom pikselu (dovoljno, a 4x brze)

// Upaljeno pozadinsko svetlo: jarko zeleno. Na slikama sa telefona: R 60-130, G 200-255, B 80-140,
// a ostatak scene (bure, plocice, privezak) je G < 120 ili neutralan.
export function isBacklit(r, g, b) {
  return g > 120 && g > r + 40 && g > b + 25;
}

/**
 * Pravougaonici upaljenih displeja, odozgo nadole.
 * upright = false: i uspravni displeji (slika slikana polozeno), npr. da se vaga izuzme iz trazenja
 * natpisa; za citanje broja se slika okrene (readScale).
 * @returns {{ x, y, width, height }[]}
 */
export function findDisplays(rgba, w, h, { upright = true } = {}) {
  const gw = Math.floor(w / GRID);
  const gh = Math.floor(h / GRID);
  const lit = new Uint8Array(gw * gh);
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      const p = (y * GRID * w + x * GRID) * 4;
      if (isBacklit(rgba[p], rgba[p + 1], rgba[p + 2])) lit[y * gw + x] = 1;
    }
  }
  const out = [];
  for (const c of connectedComponents(lit, gw, gh)) {
    const tall = !upright && c.height > c.width;
    const long = tall ? c.height : c.width;
    const aspect = tall ? c.height / c.width : c.width / c.height;
    const fill = c.area / (c.width * c.height);
    // displej je sirok pravougaonik; cifre su rupe u njemu, pa popunjenost nije 100%
    if (long * GRID < Math.min(w, h) * 0.08 || aspect < 1.6 || aspect > 7 || fill < 0.35) continue;
    out.push({ x: c.x * GRID, y: c.y * GRID, width: c.width * GRID, height: c.height * GRID });
  }
  return out.sort((a, b) => a.y - b.y);
}

// Tezina je gornji od displeja slicne sirine (ostali su cene). Jedan displej = taj.
export function pickWeightDisplay(displays) {
  if (!displays.length) return null;
  const widest = Math.max(...displays.map((d) => d.width));
  return displays.filter((d) => d.width >= widest * 0.6)[0];
}

// ---------- 2) Tamni segmenti unutar displeja ----------

function percentile(values, p) {
  const s = Float32Array.from(values).sort();
  return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0;
}

// Isecak displeja (bez ivice okvira) -> odnos svakog piksela prema podlozi (1 = kao podloga,
// manje = tamnije). Meri se R+B, ne zelena: zeleni kanal je zasicen od pozadinskog svetla
// (podloga 225, cifra 190), a u R i B je cifra jasno tamnija (podloga ~82, cifra ~50).
// Osvetljenje nije ravnomerno (jedna strana je svetlija, odsjaj), pa se podloga meri po koloni.
export function displayRatios(rgba, w, rect) {
  const insetX = Math.round(rect.width * 0.03);
  const insetY = Math.round(rect.height * 0.02);
  const x0 = rect.x + insetX;
  const y0 = rect.y + insetY;
  const cw = rect.width - 2 * insetX;
  const ch = rect.height - 2 * insetY;
  const level = new Float32Array(cw * ch); // R+B
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const p = ((y0 + y) * w + x0 + x) * 4;
      level[y * cw + x] = rgba[p] + rgba[p + 2];
    }
  }
  // podloga kolone = medijana R+B u prozoru od +-8 kolona (cifre su manjina; visi percentil vuce odsjaj)
  const colBg = new Float32Array(cw);
  const half = 8;
  for (let x = 0; x < cw; x++) {
    const vals = [];
    for (let xx = Math.max(0, x - half); xx <= Math.min(cw - 1, x + half); xx += 2) {
      for (let y = 0; y < ch; y += 2) vals.push(level[y * cw + xx]);
    }
    colBg[x] = percentile(vals, 0.5);
  }
  const ratio = new Float32Array(cw * ch);
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) ratio[y * cw + x] = colBg[x] ? level[y * cw + x] / colBg[x] : 1;
  }
  return { ratio, width: cw, height: ch, x: x0, y: y0 };
}

// Prag izmedju cifara i podloge iz same slike (Otsu nad odnosima 0.3-1.1).
// Ogranicen je na MIN..MAX: na ostroj slici cifre su ~0.65, podloga ~1.0; na mutnoj slici sa odsjajem
// cifre su tek ~0.8, pa fiksan prag tu ne nalazi nista. Maska sluzi samo da se nadju cifre;
// segmenti se citaju iz tamnoce (readSegments), sto radi i kad je kontrast slab.
const MIN_THRESHOLD = 0.7;
const MAX_THRESHOLD = 0.9;
const FALLBACK_THRESHOLD = 0.8;

export function ratioThreshold(ratio) {
  const BINS = 80;
  const lo = 0.3;
  const hi = 1.1;
  const hist = new Float64Array(BINS);
  let n = 0;
  for (const v of ratio) {
    if (v < lo || v >= hi) continue;
    hist[Math.floor(((v - lo) / (hi - lo)) * BINS)]++;
    n++;
  }
  if (!n) return FALLBACK_THRESHOLD;
  let sumAll = 0;
  for (let i = 0; i < BINS; i++) sumAll += i * hist[i];
  let wB = 0, sumB = 0, best = -1, bestT = 0;
  for (let t = 0; t < BINS; t++) {
    wB += hist[t];
    if (!wB) continue;
    const wF = n - wB;
    if (!wF) break;
    sumB += t * hist[t];
    const between = wB * wF * (sumB / wB - (sumAll - sumB) / wF) ** 2;
    if (between > best) {
      best = between;
      bestT = t;
    }
  }
  const t = lo + ((bestT + 1) / BINS) * (hi - lo);
  return Math.min(MAX_THRESHOLD, Math.max(MIN_THRESHOLD, t));
}

// Maska (polozaj cifara) i tamnoca 0..1 (za citanje segmenata)
export function displayMask(rgba, w, rect) {
  const r = displayRatios(rgba, w, rect);
  const threshold = ratioThreshold(r.ratio);
  const mask = new Uint8Array(r.ratio.length);
  const dark = new Float32Array(r.ratio.length);
  for (let i = 0; i < mask.length; i++) {
    if (r.ratio[i] < threshold) mask[i] = 1;
    dark[i] = Math.max(0, Math.min(1, 1 - r.ratio[i]));
  }
  return { mask, dark, width: r.width, height: r.height, x: r.x, y: r.y, threshold };
}

// Izbaci trake duz ivice isecka (okvir displeja, senka ivice) i sitne tacke.
// Cifre zauzimaju skoro celu visinu displeja i smeju da dodirnu ivicu (poslednja cifra je
// odmah uz desnu ivicu); traka okvira lezi duz nje.
export function dropEdgeAndSpecks(mask, w, h, minArea) {
  const out = new Uint8Array(mask.length);
  for (const c of connectedComponents(mask, w, h)) {
    const alongSide = (c.x <= 1 || c.x + c.width >= w - 1) && c.width < w * 0.08 && c.height > h * 0.5;
    const alongTopBottom = (c.y === 0 || c.y + c.height === h) && c.width > w * 0.4 && c.height < h * 0.25;
    if (alongSide || alongTopBottom || c.area < minArea) continue;
    for (const i of c.pixels) out[i] = 1;
  }
  return out;
}

// LCD cifre su iskosene udesno. Trazi se nagib pri kom je profil kolona najostriji (najveci zbir
// kvadrata broja piksela po koloni): tada svaka uspravna crta staje u najmanje kolona.
export function estimateShear(mask, w, h) {
  const offset = Math.ceil(h * 0.1) + 1;
  const size = w + Math.ceil(h * 0.4) + offset + 2;
  let best = 0;
  let bestScore = -1;
  for (let i = -10; i <= 40; i++) {
    const s = i * 0.01;
    const cols = new Uint32Array(size);
    for (let y = 0; y < h; y++) {
      const shift = Math.round(s * (h - 1 - y)); // gornji red ide najvise ulevo
      for (let x = 0; x < w; x++) if (mask[y * w + x]) cols[x - shift + offset + Math.ceil(h * 0.3)]++;
    }
    let score = 0;
    for (const c of cols) score += c * c;
    if (score > bestScore) {
      bestScore = score;
      best = s;
    }
  }
  return Math.round(best * 100) / 100;
}

// Ispravlja nagib: maska (Uint8Array) ili tamnoca (Float32Array), ista geometrija za obe
export function unshear(values, w, h, s) {
  const pad = Math.ceil(Math.abs(s) * h) + 1;
  const nw = w + pad;
  const out = new values.constructor(nw * h);
  for (let y = 0; y < h; y++) {
    const shift = Math.round(s * (h - 1 - y));
    for (let x = 0; x < w; x++) {
      const v = values[y * w + x];
      if (!v) continue;
      const nx = x - shift + (s > 0 ? pad : 0);
      if (nx >= 0 && nx < nw) out[y * nw + nx] = v;
    }
  }
  return { mask: out, width: nw, height: h };
}

// ---------- 3) Cifre i segmenti ----------

// Segmenti:  a = gore, b = gore desno, c = dole desno, d = dole, e = dole levo, f = gore levo, g = sredina
// Zone su [x0, x1, y0, y1] u delovima okvira cifre. Uspravni segmenti zauzimaju do ~30% sirine,
// pa vodoravne zone uzimaju samo srednju trecinu (inace bi g kod "0" video ivice uspravnih).
const SEGMENT_ZONES = {
  a: [0.33, 0.67, 0.0, 0.2],
  b: [0.62, 1.0, 0.12, 0.45],
  c: [0.62, 1.0, 0.55, 0.88],
  d: [0.33, 0.67, 0.8, 1.0],
  e: [0.0, 0.38, 0.55, 0.88],
  f: [0.0, 0.38, 0.12, 0.45],
  g: [0.33, 0.67, 0.4, 0.6],
};
const SEGMENT_ORDER = "abcdefg";

// Upaljeni segmenti za svaku cifru (vise varijanti: 6/7/9 se na nekim vagama crtaju bez repa)
const DIGIT_PATTERNS = [
  ["0", "abcdef"],
  ["1", "bc"],
  ["2", "abdeg"],
  ["3", "abcdg"],
  ["4", "bcfg"],
  ["5", "acdfg"],
  ["6", "acdefg"],
  ["6", "cdefg"],
  ["7", "abc"],
  ["7", "abcf"],
  ["8", "abcdefg"],
  ["9", "abcdfg"],
  ["9", "abcfg"],
];

// Prosecna tamnoca zone (maska 0/1 ili tamnoca 0..1)
function zoneDarkness(dark, w, x0, x1, y0, y1) {
  let sum = 0;
  let all = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      all++;
      sum += dark[y * w + x] || 0;
    }
  }
  return all ? sum / all : 0;
}

/**
 * Ukljuceni segmenti u okviru cifre, npr. "abcdg".
 * Segment je upaljen kad je njegova zona bar ON_SHARE tamna kao najtamnija zona iste cifre:
 * poredi se unutar cifre, pa radi i na slabom kontrastu (ugaseni segmenti su tek malo svetliji).
 */
const ON_SHARE = 0.45;

export function readSegments(dark, w, box) {
  const shares = {};
  for (const seg of SEGMENT_ORDER) {
    const [fx0, fx1, fy0, fy1] = SEGMENT_ZONES[seg];
    shares[seg] = zoneDarkness(
      dark,
      w,
      Math.floor(box.x + fx0 * box.width),
      Math.ceil(box.x + fx1 * box.width),
      Math.floor(box.y + fy0 * box.height),
      Math.ceil(box.y + fy1 * box.height),
    );
  }
  const strongest = Math.max(...Object.values(shares));
  const limit = Math.max(0.02, strongest * ON_SHARE);
  return { on: [...SEGMENT_ORDER].filter((s) => shares[s] >= limit).join(""), shares };
}

/** Segmenti -> cifra. Bez tacnog poklapanja uzima najblizu (razlika u 1 segmentu) sa manjom sigurnoscu. */
export function segmentsToDigit(on) {
  let best = null;
  for (const [digit, pattern] of DIGIT_PATTERNS) {
    let diff = 0;
    for (const s of SEGMENT_ORDER) if (on.includes(s) !== pattern.includes(s)) diff++;
    if (!best || diff < best.diff) best = { digit, diff };
  }
  if (!best || best.diff > 1) return { digit: "?", prob: 0 };
  return { digit: best.digit, prob: best.diff === 0 ? 1 : 0.6 };
}

/**
 * Tamnoca zona -> cifra, poredjenjem sa svakim sablonom: upaljeni segmenti sablona treba da budu
 * tamni, a ugaseni svetli. Radi i kad je jedan segment bled (odsjaj, mutna slika), gde bi stroga
 * granica dala "najblizu" cifru. Sigurnost = koliko je najbolji sablon ispred drugog (druge cifre).
 */
export function sharesToDigit(shares) {
  const strongest = Math.max(...Object.values(shares));
  if (strongest <= 0) return { digit: "?", prob: 0, second: null };
  const n = Object.fromEntries(Object.entries(shares).map(([k, v]) => [k, v / strongest]));
  // slaganje: upaljen segment sablona dobija svoju tamnocu, ugasen (1 - tamnoca)
  const scores = new Map();
  for (const [digit, pattern] of DIGIT_PATTERNS) {
    let score = 0;
    for (const s of SEGMENT_ORDER) score += pattern.includes(s) ? n[s] : 1 - n[s];
    if (!scores.has(digit) || score > scores.get(digit)) scores.set(digit, score);
  }
  const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]);
  const [digit, top] = ranked[0];
  const [second, next] = ranked[1];
  // Sigurno je kad se od druge cifre razlikuje bar za jedan jasan segment: segment koji nije
  // "na pola" (tamnoca 0.25 ili 0.75 vec daje razliku 0.5).
  const prob = Math.max(0, Math.min(1, (top - next) / 0.5));
  return { digit, prob: Math.round(prob * 100) / 100, second };
}

// Kolone sa tintom -> grupe (cifre, tacka). Segmenti iste cifre se po kolonama preklapaju.
// Gledaju se samo redovi y0..y1 (bez njih: ceo isecak).
function columnRuns(mask, w, h, y0 = 0, y1 = h) {
  const hasInk = (x) => {
    for (let y = y0; y < y1; y++) if (mask[y * w + x]) return true;
    return false;
  };
  const runs = [];
  let start = -1;
  for (let x = 0; x <= w; x++) {
    const any = x < w && hasInk(x);
    if (any && start < 0) start = x;
    if (!any && start >= 0) {
      let top = h, bottom = -1;
      for (let y = 0; y < h; y++) {
        for (let xx = start; xx < x; xx++) {
          if (mask[y * w + xx]) {
            if (y < top) top = y;
            if (y > bottom) bottom = y;
            break;
          }
        }
      }
      runs.push({ x: start, width: x - start, top, bottom });
      start = -1;
    }
  }
  return runs;
}

// Red cifara: visoke kolone. Traka okvira uz levu ivicu (visoka kao cifre, ali niza) i ono sto je
// osetno vise od cifara nisu cifre. Gornja/donja ivica su krajnje tacke cifara, ne medijana:
// "1" nema gornji i donji segment, pa bi sa dve jedinice medijana spustila vrh reda.
function digitRows(runs) {
  const inside = runs.filter((r) => r.x > 1);
  const pool = inside.length ? inside : runs;
  const tallest = Math.max(...pool.map((r) => r.bottom - r.top + 1));
  const tall = pool.filter((r) => r.bottom - r.top + 1 >= tallest * 0.55);
  const heights = tall.map((r) => r.bottom - r.top + 1).sort((a, b) => a - b);
  const medianH = heights[Math.floor(heights.length / 2)];
  const digitRuns = tall.filter((r) => r.bottom - r.top + 1 <= medianH * 1.15);
  return {
    digitRuns,
    top: Math.min(...digitRuns.map((r) => r.top)),
    bottom: Math.max(...digitRuns.map((r) => r.bottom)),
  };
}

// Razmak izmedju cifara. Cifre (i "1") su poravnate udesno u celijama istog razmaka, pa su
// razlike desnih ivica umnozak razmaka. Razmak se bira glasanjem po parovima desnih ivica:
// radi i kad se na mutnoj slici cifra raspadne na dve uspravne crte (8 -> "1 1").
const GLYPH_PER_PITCH = 0.7; // cifra zauzima desnih ~70% celije, ostalo je razmak (i tacka)
const MIN_DIGIT_H = 20; // px; manje (slikano izdaleka) se cita nepouzdano
export const UNSURE_CAP = 0.6;
const PITCH_RATIO = [0.5, 0.65]; // razmak cifara / visina cifre za vagu DY-F1 (izmereno 0.56-0.58)
const EVEN_DARKNESS = 0.65;

export function digitPitch(rights, digitH) {
  let best = digitH * 0.62;
  let bestScore = 0;
  for (let p = digitH * 0.4; p <= digitH * 0.9; p += 0.5) {
    const tol = Math.max(2, p * 0.06);
    let score = 0;
    for (let i = 0; i < rights.length; i++) {
      for (let j = i + 1; j < rights.length; j++) {
        const d = Math.abs(rights[j] - rights[i]);
        const k = Math.round(d / p);
        if (k >= 1 && k <= 4 && Math.abs(d - k * p) <= tol) score += 1 / k;
      }
    }
    if (score > bestScore + 1e-9) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

// Mreza celija: razmak, sirina cifre i desna ivica poslednje cifre. Racuna se iz kolona bez
// decimalne tacke (vidi readDisplayDigits), pa je desna ivica svake cifre na mrezi, i kod "1".
// - razmak: glasanje (digitPitch), pa prava kroz desne ivice (najmanji kvadrati), da se mala
//   greska razmaka ne sabira preko vise cifara;
// - sirina cifre = najsira kolona do 0.85 razmaka (3 i 7 nemaju leve segmente pa su uze).
export function digitGrid(digitRuns, digitH) {
  const rights = digitRuns.map((r) => r.x + r.width).sort((a, b) => a - b);
  let pitch = digitPitch(rights, digitH);
  const lastRight = rights[rights.length - 1];
  // preciziranje: k = broj celija od poslednje; prava r = lastRight - k * pitch kroz (k, r)
  const pts = rights.map((r) => ({ k: Math.round((lastRight - r) / pitch), r })).filter((p) => p.k >= 1);
  const good = pts.filter((p) => Math.abs(lastRight - p.k * pitch - p.r) <= pitch * 0.2);
  if (good.length) {
    const num = good.reduce((sum, p) => sum + p.k * (lastRight - p.r), 0);
    const den = good.reduce((sum, p) => sum + p.k * p.k, 0);
    pitch = num / den;
  }
  const widths = digitRuns.map((r) => r.width).filter((v) => v <= pitch * 0.85);
  const widest = widths.length ? Math.max(...widths) : 0;
  const glyphW = widest >= pitch * 0.5 ? widest : pitch * GLYPH_PER_PITCH;
  return { pitch, glyphW, lastRight };
}

/**
 * Cita broj sa maske displeja (vec ispravljen nagib). Maska daje polozaj cifara,
 * a segmenti se citaju iz `dark` (tamnoca 0..1); bez nje iz same maske.
 * Cita se celija po celija zdesna nalevo, dok ima cifara.
 * opts.integer: displej bez decimala (vaga za kafu, grami): tacka se ne trazi niti podrazumeva.
 * opts.pitchRatio: [min, max] razmak/visina cifre za font te vage (podrazumevano DY-F1).
 * @returns {{ text, value, digits: [{digit, prob, second, segments}], confidence, decimalFound, problems }}
 */
export function readDisplayDigits(mask, w, h, dark = mask, { integer = false, pitchRatio = PITCH_RATIO } = {}) {
  const empty = { text: "", value: null, digits: [], confidence: 0, decimalFound: false, problems: ["nema cifara"] };
  const runs = columnRuns(mask, w, h).filter((r) => r.bottom >= r.top);
  if (!runs.length) return empty;
  const { digitRuns, top, bottom } = digitRows(runs);
  const digitH = bottom - top + 1;
  if (digitH < 8) return empty;
  // Mreza se racuna iz gornjih ~80% reda: decimalna tacka je pri dnu i inace se spoji sa cifrom
  // (3 bez levih segmenata + tacka = kolona pomerena udesno). Svaka cifra ima segment u gornjem delu.
  const upperRuns = columnRuns(mask, w, h, top, Math.round(bottom - digitH * 0.2))
    .filter((r) => r.bottom >= r.top && r.x > 1 && r.bottom - r.top + 1 >= digitH * 0.3);
  const grid = digitGrid(upperRuns.length ? upperRuns : digitRuns, digitH);
  const { pitch, glyphW, lastRight } = grid;

  // celije zdesna nalevo
  const cells = [];
  for (let right = lastRight; right - glyphW >= -pitch * 0.15; right -= pitch) {
    const x = Math.max(0, Math.round(right - glyphW));
    const box = { x, y: top, width: Math.min(w, Math.round(right)) - x, height: digitH };
    const { on, shares } = readSegments(dark, w, box);
    cells.push({ box, on, shares, strongest: Math.max(...Object.values(shares)) });
  }
  // Ugaseni segmenti ("senke") i prazne celije su mnogo svetliji od upaljenih:
  // celija je cifra samo ako je bar polovinu tamna kao najtamnija.
  const darkest = Math.max(...cells.map((c) => c.strongest));
  const lit = cells.map((c) => c.strongest >= darkest * 0.5);
  let used = 0;
  while (used < cells.length && lit[used]) used++; // zdesna, do prve prazne celije
  const chosen = cells.slice(0, used).reverse();
  if (!chosen.length) return empty;

  const digits = chosen.map((c) => ({ ...sharesToDigit(c.shares), segments: c.on }));

  // Decimalna tacka: tamna mrlja pri dnu, u razmaku izmedju dve celije. Na manjoj slici tacka ima
  // svega par piksela, pa se razmak sa tackom poredi sa ostalim razmacima umesto sa fiksnom granicom.
  const gaps = [];
  for (let i = 0; i < chosen.length - 1; i++) {
    const gapX0 = chosen[i].box.x + chosen[i].box.width;
    const gapX1 = chosen[i + 1].box.x;
    const y0 = Math.floor(bottom - digitH * 0.2);
    const y1 = Math.min(h, Math.ceil(bottom + digitH * 0.06) + 1);
    gaps.push(gapX1 - gapX0 >= 2 ? zoneDarkness(mask, w, gapX0, gapX1, y0, y1) : 0);
  }
  const ranked = gaps.map((share, i) => ({ share, i })).sort((a, b) => b.share - a.share);
  const dot = ranked[0];
  const runnerUp = ranked[1] ? ranked[1].share : 0;
  const decimalAfter = !integer && dot && dot.share >= 0.1 && dot.share >= runnerUp * 2.5 ? dot.i : -1;
  // Vaga za tezinu uvek prikazuje dve decimale; ako tacka nije nadjena, podrazumeva se.
  const decimalFound = decimalAfter >= 0;
  const cut = integer ? -1 : decimalFound ? decimalAfter + 1 : digits.length >= 3 ? digits.length - 2 : -1;
  const intPart = digits.slice(0, cut < 0 ? digits.length : cut).map((d) => d.digit).join("");
  const fracPart = cut < 0 ? "" : digits.slice(cut).map((d) => d.digit).join("");
  const text = fracPart ? `${intPart || "0"}.${fracPart}` : intPart;
  const value = /^\d+(\.\d+)?$/.test(text) ? Number(text) : null;
  // Provere kvaliteta. Svaka koja ne prodje = citanje je nesigurno (zuto, konobar slika ponovo):
  // - bez pronadjene tacke mesto zareza je samo pretpostavka (mutno 18.00 -> "1.87" sa 95%);
  // - premale cifre (slikano izdaleka);
  // - mreza ne odgovara fontu vage: razmak/visina cifre je na DY-F1 uvek ~0.57 (mutno 18.00 -> 0.46);
  // - upaljene cifre nisu podjednako tamne (mutno/odsjaj: najsvetlija < 0.65 najtamnije).
  const problems = [];
  if (!integer && !decimalFound) problems.push("tacka");
  if (digitH < MIN_DIGIT_H) problems.push("male cifre");
  const ratio = pitch / digitH;
  if (ratio < pitchRatio[0] || ratio > pitchRatio[1]) problems.push("raspored");
  const strengths = chosen.map((c) => c.strongest);
  if (Math.min(...strengths) < Math.max(...strengths) * EVEN_DARKNESS) problems.push("kontrast");
  let confidence = Math.min(...digits.map((d) => d.prob));
  if (problems.length) confidence = Math.min(confidence, UNSURE_CAP);
  return { text, value, digits, confidence, decimalFound, problems };
}

// ---------- 4) Sve zajedno ----------

// Okret slike za 90 stepeni (dir = 1: u smeru kazaljke, -1: suprotno)
export function rotate90(rgba, w, h, dir) {
  const out = new Uint8Array(rgba.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // nova slika je h x w
      const nx = dir === 1 ? h - 1 - y : y;
      const ny = dir === 1 ? x : w - 1 - x;
      const src = (y * w + x) * 4;
      const dst = (ny * h + nx) * 4;
      out[dst] = rgba[src];
      out[dst + 1] = rgba[src + 1];
      out[dst + 2] = rgba[src + 2];
      out[dst + 3] = rgba[src + 3];
    }
  }
  return out;
}

function readUpright(rgba, w, h) {
  const display = pickWeightDisplay(findDisplays(rgba, w, h));
  if (!display) return null;
  const r = displayMask(rgba, w, display);
  const cleaned = dropEdgeAndSpecks(r.mask, r.width, r.height, Math.max(4, Math.round(r.height * 0.02)));
  const shear = estimateShear(cleaned, r.width, r.height);
  const straight = unshear(cleaned, r.width, r.height, shear);
  const straightDark = unshear(r.dark, r.width, r.height, shear);
  const read = readDisplayDigits(straight.mask, straight.width, straight.height, straightDark.mask);
  return { display, rotated: 0, shear, threshold: r.threshold, clean: straight, ...read };
}

/**
 * Cela slika -> tezina sa vage.
 * Ako vodoravni displej nije nadjen, slika je verovatno slikana polozeno (displeji su uspravni):
 * proba se okret za 90 stepeni na obe strane i uzima bolje citanje. `display` je tada u
 * koordinatama okrenute slike, a `rotated` kaze koji okret je upotrebljen.
 * @returns {null | { display, rotated, text, value, digits, confidence, decimalFound, problems, shear, threshold, clean }}
 */
export function readScale(rgba, w, h) {
  const upright = readUpright(rgba, w, h);
  if (upright) return upright;
  let best = null;
  for (const dir of [1, -1]) {
    const r = readUpright(rotate90(rgba, w, h, dir), h, w);
    if (!r || !r.text) continue;
    const score = r.confidence + (r.problems.length ? 0 : 1);
    if (!best || score > best.score) best = { score, read: { ...r, rotated: dir * 90 } };
  }
  return best ? best.read : null;
}
