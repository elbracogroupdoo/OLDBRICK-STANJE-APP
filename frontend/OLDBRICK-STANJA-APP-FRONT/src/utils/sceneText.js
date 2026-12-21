// Cela slika (vaga + papiric, bilo gde u kadru) -> broj sa vage i naziv piva (task 032).
// Nema okvira: tinta se nadje na celoj slici, slova/cifre u istom redu se spoje u blokove,
// a onda se svaki blok proba kao broj i kao naziv. Funkcije rade nad nizovima, bez DOM-a.
import {
  DIGIT_H,
  adaptiveInkMask,
  removeLongLines,
  removeLongVerticalLines,
  removeSpecks,
  scaleMaskBox,
  toGray,
} from "./imagePrep.js";
import { connectedComponents } from "./digitReader.js";

// Tinta na celoj slici: bez linija sveske, ivica, mrlja i onoga sto dodiruje ivicu kadra.
// Granice su u pikselima (slika je do 1600 px), a ne u odnosu na velicinu slike kao kod isecka:
// na celoj slici natpis je mali deo kadra.
export function cleanSceneMask(gray, w, h) {
  const ink = adaptiveInkMask(gray, w, h, 15, 0.15);
  // linije na malom papiricu su kratke; 150 px je i dalje vise od najduzeg poteza slova/cifre
  const noV = removeLongVerticalLines(ink, w, h, Math.min(Math.round(h * 0.6), 150));
  const noLines = removeLongLines(noV, w, h, Math.min(Math.round(w * 0.35), 150));
  return removeSpecks(noLines, w, h, 25, true);
}

function median(values) {
  const s = [...values].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
}

// Delovi tinte -> blokovi teksta (jedan natpis u jednom redu). Dva dela su u istom bloku
// ako se po visini preklapaju (isti red) i razmak izmedju njih nije veci od visine slova.
export function findTextBlocks(mask, w, h) {
  const comps = connectedComponents(mask, w, h).filter((c) => c.height >= 6 && c.height <= h * 0.5);
  const parent = comps.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < comps.length; i++) {
    for (let j = i + 1; j < comps.length; j++) {
      const a = comps[i], b = comps[j];
      const big = Math.max(a.height, b.height);
      const small = Math.min(a.height, b.height);
      const vOverlap = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
      const gap = Math.max(a.x, b.x) - Math.min(a.x + a.width, b.x + b.width);
      // isti red: preklapanje po visini; manji deo (zarez, tacka) sme da visi ispod
      if (vOverlap >= 0.4 * small && gap <= big && small >= 0.2 * big) parent[find(i)] = find(j);
    }
  }
  const groups = new Map();
  comps.forEach((c, i) => {
    const r = find(i);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(c);
  });
  // reci -> red: razmak izmedju reci je do ~2.5 visine slova ("Paulaner  Psenica")
  const words = [...groups.values()];
  let merged = true;
  while (merged) {
    merged = false;
    outer: for (let i = 0; i < words.length; i++) {
      for (let j = i + 1; j < words.length; j++) {
        if (sameLine(box(words[i]), box(words[j]))) {
          words[i] = words[i].concat(words[j]);
          words.splice(j, 1);
          merged = true;
          break outer;
        }
      }
    }
  }

  const blocks = [];
  for (const parts of words) {
    const b = box(parts);
    // natpis: bar dva znaka ili jedan krupan; sirok bar koliko je visok
    if (parts.length < 2 && b.charH < 20) continue;
    if (b.width < 0.5 * b.height) continue;
    blocks.push(b);
  }
  return blocks.sort((a, b) => b.ink - a.ink);
}

function box(parts) {
  const x = Math.min(...parts.map((p) => p.x));
  const y = Math.min(...parts.map((p) => p.y));
  const x2 = Math.max(...parts.map((p) => p.x + p.width));
  const y2 = Math.max(...parts.map((p) => p.y + p.height));
  return {
    x,
    y,
    width: x2 - x,
    height: y2 - y,
    parts: parts.length,
    charH: median(parts.map((p) => p.height)),
    ink: parts.reduce((s, p) => s + p.area, 0),
  };
}

function sameLine(a, b) {
  const small = Math.min(a.height, b.height);
  const vOverlap = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  const gap = Math.max(a.x, b.x) - Math.min(a.x + a.width, b.x + b.width);
  const charH = Math.max(a.charH, b.charH);
  // slicna velicina slova: natpis na papiricu i cifre displeja se ne spajaju samo zato sto su u istom redu
  const similar = Math.min(a.charH, b.charH) >= 0.6 * charH;
  return vOverlap >= 0.5 * small && gap <= 2.5 * charH && similar;
}

// Blok -> maska kao iz extractDigits (cifre visine DIGIT_H, beli rub), za citace
export function blockMask(mask, w, block) {
  return scaleMaskBox(mask, w, block, DIGIT_H, Math.round(DIGIT_H * 0.4));
}

// Srednja osvetljenost (medijana) unutar bloka: tamno = svetle cifre na tamnom (LED displej)
function blockMedian(gray, w, b) {
  const hist = new Uint32Array(256);
  let n = 0;
  for (let y = b.y; y < b.y + b.height; y++)
    for (let x = b.x; x < b.x + b.width; x++) {
      hist[gray[y * w + x]]++;
      n++;
    }
  let seen = 0;
  for (let v = 0; v < 256; v++) {
    seen += hist[v];
    if (seen * 2 >= n) return v;
  }
  return 255;
}

function overlaps(a, b) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

// Kandidati: blokovi tamnog teksta na svetlom (papir, LCD) i svetlog na tamnom (LED displej)
export function sceneCandidates(rgba, w, h, maxPerKind = 8) {
  const gray = toGray(rgba);
  const inv = new Uint8Array(gray.length);
  for (let i = 0; i < gray.length; i++) inv[i] = 255 - gray[i];
  const out = [];
  for (const inverted of [false, true]) {
    const mask = cleanSceneMask(inverted ? inv : gray, w, h);
    const blocks = findTextBlocks(mask, w, h)
      // obrnute boje vaze samo za tamnu podlogu, obicne samo za svetlu (inace "tinta" = oreol oko slova)
      .filter((b) => (blockMedian(gray, w, b) < 110) === inverted)
      .slice(0, maxPerKind);
    for (const block of blocks) out.push({ block, inverted, clean: blockMask(mask, w, block) });
  }
  return out;
}

// Bodovi za "ovo je broj": prosecna sigurnost cifara, manje ako je samo jedna cifra
export function numberScore(read) {
  const real = read.digits.filter((d) => !d.sep);
  if (!real.length) return 0;
  const mean = real.reduce((s, d) => s + d.prob, 0) / real.length;
  return mean * Math.min(1, real.length / 2);
}

const MIN_NUMBER_SCORE = 0.5;

// readNumber(clean) -> rezultat readDigits; readName(clean) -> Promise<string[]> (OCR tekstovi);
// matchName(texts) -> rezultat matchBeer.
// Svaki blok dobija bodove "broj" (sigurnost cifara) i, ako je na svetloj podlozi, "naziv"
// (slicnost sa najblizim pivom). Bira se par razlicitih blokova sa najvecim zbirom — tako
// natpis "Kozel" ne moze da "pojede" broj samo zato sto je slucajno procitan kao cifre.
export async function analyzeScene(candidates, { readNumber, readName, matchName, maxNames = 3 }) {
  const scored = candidates.map((c) => {
    const read = readNumber(c.clean);
    return { ...c, read, numberScore: numberScore(read), nameScore: 0 };
  });
  // Tesseract je spor: naziv se trazi samo u najvecim blokovima na svetloj podlozi
  for (const c of scored.filter((s) => !s.inverted).slice(0, maxNames)) {
    c.texts = await readName(c.clean);
    c.match = matchName(c.texts);
    c.nameScore = c.match.candidates.length ? c.match.candidates[0].score : 0;
  }

  let best = null;
  for (const n of scored) {
    if (n.numberScore < MIN_NUMBER_SCORE) continue;
    for (const m of scored) {
      if (m === n || !m.match || overlaps(m.block, n.block)) continue;
      const total = n.numberScore + m.nameScore;
      if (!best || total > best.total) best = { number: n, name: m, total };
    }
  }
  if (best) return { number: best.number, name: best.name };
  // samo jedno od dva (npr. papiric nije u kadru)
  const number = scored.filter((s) => s.numberScore >= MIN_NUMBER_SCORE).sort((a, b) => b.numberScore - a.numberScore)[0] || null;
  const name = scored.filter((s) => s.match && s !== number).sort((a, b) => b.nameScore - a.nameScore)[0] || null;
  return { number, name };
}
