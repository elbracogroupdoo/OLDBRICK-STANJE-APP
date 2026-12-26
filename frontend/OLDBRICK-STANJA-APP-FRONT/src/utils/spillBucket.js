// Prosuto pivo (task 040): bela/bez kanta sa rucno farbanim oznakama litara (crne mrlje sa
// utisnutim brojem: 3L, 4L, 5L...). Pivo sa penom je ispod najnize vidljive oznake.
//   1) oznake: tamne siroke mrlje jedna ispod druge (ista kolona);
//   2) nivo: ispod najnize oznake, red gde prestaje bez boja zida (pena je siva/bela: R-B pada);
//   3) vrednost: oznaka - (nivo - oznaka) / razmak. Razmak ispod najnize oznake se procenjuje iz
//      poslednja dva razmaka (kamera gleda odozgo, pa su nize oznake na slici sve blize).
// Broj na oznaci se ne cita (utisnute cifre se jedva vide): konobar potvrdi najnizu oznaku, a
// podrazumevano se pretpostavlja da je gornja vidljiva oznaka TOP_MARK.
// Uvek predlog za proveru. Funkcije rade nad RGBA nizovima, bez DOM-a, da bi mogle da se testiraju.
import { connectedComponents } from "./digitReader.js";
import { grayDown, localDark } from "./coffeeScale.js";

export const TOP_MARK = 7; // najvisa oznaka na kanti (vidi se pri vrhu kad je slikana cela kolona)
export const SPILL_CAP = 0.6; // sigurnost: uvek za proveru
// Nivo iznad 6L: iznad piva je samo oznaka 7L, pa se razmak (1 L) procenjuje iz visine te oznake.
// Na prvoj slici: razmak 7L->6L = 4.7 visina oznake 7L (kalibrisano na jednoj fotografiji kante).
export const SPACING_PER_MARK_HEIGHT = 4.7;
export const ONE_MARK_PROBLEM = "procena iz jedne oznake";

/**
 * Oznake litara: tamne siroke mrlje u istoj koloni, odozgo nadole.
 * @returns {{ x, y, width, height, cy }[]} u koordinatama originalne slike (cy = sredina)
 */
export function findMarks(rgba, w, h) {
  const small = grayDown(rgba, w, h);
  const f = small.f;
  const minSide = Math.min(small.w, small.h);
  // Gornje oznake su blede (oznaka 6 u probi: samo ~20% tamnija od zida), pa je prag nizak;
  // sum (senke, mrlje u pivu) odbacuju provera zida iznad oznake i ujednacen razmak.
  // Utisnuta cifra (svetla) cepa mrlju na delove: spajanje po vodoravnoj liniji.
  const mask = closeRows(localDark(small.g, small.w, small.h, Math.round(minSide / 5), 0.15), small.w, small.h, Math.max(2, Math.round(small.w * 0.025)));
  const blobs = connectedComponents(mask, small.w, small.h).filter((c) => {
    const aspect = c.width / c.height;
    const fill = c.area / (c.width * c.height);
    return (
      aspect >= 1.8 &&
      c.width >= small.w * 0.06 &&
      c.width <= small.w * 0.6 &&
      c.height >= small.h * 0.006 &&
      fill >= 0.3 &&
      onWall(rgba, w, h, c, f)
    );
  });
  // kolona: najvise mrlja cije su sredine blizu po x i slicne sirine. Bez kolone (nivo iznad 6L,
  // vidi se samo 7L): najveca mrlja; da li je to oznaka, proverava se nivoom piva ispod nje.
  let best = blobs.length ? [blobs.reduce((a, b) => (b.area > a.area ? b : a))] : [];
  for (const a of blobs) {
    const ax = a.x + a.width / 2;
    const col = blobs.filter((b) => {
      const bx = b.x + b.width / 2;
      const ratio = Math.max(a.width, b.width) / Math.min(a.width, b.width);
      return Math.abs(bx - ax) <= Math.max(a.width, b.width) * 0.6 && ratio <= 2.5;
    });
    if (col.length > best.length) best = col;
  }
  const marks = best
    .map((c) => ({ x: c.x * f, y: c.y * f, width: c.width * f, height: c.height * f, cy: (c.y + c.height / 2) * f }))
    .sort((a, b) => a.cy - b.cy);
  return evenlySpaced(dropFragments(marks));
}

// Deo iste oznake (rucno farbana oznaka ponekad ima zasebnu crtu tik ispod, npr. 2L): dve mrlje
// blize od 1.5 visine oznake su jedna oznaka, ostaje veca. Prave susedne oznake su ~4-5 visina daleko.
export function dropFragments(marks) {
  const out = [];
  for (const m of marks) {
    const prev = out[out.length - 1];
    if (prev && m.cy - prev.cy < Math.max(prev.height, m.height) * 1.5) {
      if (m.width * m.height > prev.width * prev.height) out[out.length - 1] = m;
    } else out.push(m);
  }
  return out;
}

// Zid kante iznad mrlje: bez (R-B jasno pozitivan) i svetao. Mrlja u pivu/peni ili na senci nije oznaka.
function onWall(rgba, w, h, c, f) {
  const y1 = c.y * f - 1;
  const y0 = Math.max(0, y1 - Math.max(3, c.height * f));
  if (y1 <= y0) return false;
  const x0 = Math.round((c.x + c.width * 0.2) * f);
  const x1 = Math.round((c.x + c.width * 0.8) * f);
  let rb = 0, lum = 0, n = 0;
  for (let y = y0; y < y1; y += 2) {
    const col = rowColor(rgba, w, y, x0, Math.min(w, x1));
    rb += col.rb;
    lum += col.lum;
    n++;
  }
  return rb / n >= 35 && lum / n >= 140;
}

// Oznake su na (skoro) jednakom razmaku: krajnja oznaka koja odskace (razmak < 0.55 ili > 1.6
// medijane) se izbacuje, dok ih ima bar 2. Jedna oznaka ostaje kakva jeste.
// (SPACING_PER_MARK_HEIGHT je definisan gore.)
function evenlySpaced(marks) {
  let list = marks.slice();
  while (list.length >= 3) {
    const gaps = list.slice(1).map((m, i) => m.cy - list[i].cy);
    const med = [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length / 2)];
    const bad = (g) => g < med * 0.55 || g > med * 1.6;
    if (bad(gaps[gaps.length - 1])) list = list.slice(0, -1);
    else if (bad(gaps[0])) list = list.slice(1);
    else break;
  }
  // Dve oznake: razmak mora odgovarati velicini gornje oznake, a visine slicne (tanka mrlja na
  // ivici pene tik ispod nivoa nije oznaka). Granice su siroke jer su oznake rucno farbane razlicite debljine.
  if (list.length === 2) {
    const gap = list[1].cy - list[0].cy;
    const expected = list[0].height * SPACING_PER_MARK_HEIGHT;
    const heights = Math.max(list[0].height, list[1].height) / Math.min(list[0].height, list[1].height);
    // susedne prave oznake: visine se razlikuju do ~1.4x (u probi 10/7)
    if (gap < expected * 0.55 || gap > expected * 1.8 || heights > 2) list = list.slice(0, 1);
  }
  return list;
}

// Popunjava vodoravne praznine do `gap` piksela izmedju tamnih piksela istog reda
function closeRows(mask, w, h, gap) {
  const out = new Uint8Array(mask);
  for (let y = 0; y < h; y++) {
    let lastInk = -1;
    for (let x = 0; x < w; x++) {
      if (!mask[y * w + x]) continue;
      if (lastInk >= 0 && x - lastInk > 1 && x - lastInk <= gap) for (let k = lastInk + 1; k < x; k++) out[y * w + k] = 1;
      lastInk = x;
    }
  }
  return out;
}

// Prosek R-B i osvetljenosti reda y u traci x0..x1
function rowColor(rgba, w, y, x0, x1) {
  let rb = 0, lum = 0, n = 0;
  for (let x = x0; x < x1; x++) {
    const p = (y * w + x) * 4;
    rb += rgba[p] - rgba[p + 2];
    lum += 0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2];
    n++;
  }
  return { rb: rb / n, lum: lum / n };
}

/**
 * Nivo piva ispod najnize oznake: prvi red (3 zaredom) gde je R-B trake manji od 60% R-B zida.
 * Zid se meri izmedju dve najnize oznake (bez samih oznaka); sa jednom oznakom iznad nje.
 * @returns {number | null} y u koordinatama slike
 */
export function findSurface(rgba, w, h, marks) {
  if (!marks.length) return null;
  const last = marks[marks.length - 1];
  // traka: srednjih 60% sirine oznaka
  const left = Math.max(...marks.map((m) => m.x));
  const right = Math.min(...marks.map((m) => m.x + m.width));
  const x0 = Math.max(0, Math.round(left + (right - left) * 0.2));
  const x1 = Math.min(w, Math.round(right - (right - left) * 0.2));
  if (x1 - x0 < 3) return null;
  const wall = [];
  const wallFrom = marks.length >= 2 ? marks[marks.length - 2].y + marks[marks.length - 2].height : last.y - last.height * 2;
  for (let y = Math.max(0, Math.round(wallFrom)); y < last.y; y++) wall.push(rowColor(rgba, w, y, x0, x1).rb);
  if (!wall.length) return null;
  wall.sort((a, b) => a - b);
  const wallRb = wall[Math.floor(wall.length / 2)];
  if (wallRb < 15) return null; // zid nije bez (los snimak ili druga kanta)
  const spacing = marks.length >= 2 ? last.cy - marks[marks.length - 2].cy : spacingBelow(marks);
  const start = Math.round(last.y + last.height + spacing * 0.05);
  const end = Math.min(h - 3, Math.round(last.cy + spacing * 1.6));
  for (let y = start; y < end; y++) {
    let ok = true;
    for (let k = 0; k < 3 && ok; k++) if (rowColor(rgba, w, y + k, x0, x1).rb >= wallRb * 0.6) ok = false;
    if (ok) return y;
  }
  return null;
}

/**
 * Razmak (u slici) jednog litra ispod najnize oznake: poslednji razmak, smanjen kao sto se smanjuju
 * razmaci ka dnu. Sa jednom oznakom: iz njene visine (SPACING_PER_MARK_HEIGHT).
 */
export function spacingBelow(marks) {
  const n = marks.length;
  if (n === 1) return marks[0].height * SPACING_PER_MARK_HEIGHT;
  const s1 = marks[n - 1].cy - marks[n - 2].cy;
  if (n < 3) return s1;
  const s2 = marks[n - 2].cy - marks[n - 3].cy;
  return s1 * Math.min(1, Math.max(0.7, s1 / s2));
}

/** Litri: najniza oznaka (broj) minus deo litra do nivoa; zaokruzeno na 0,1. */
export function spillLiters(lowestLabel, marks, surfaceY) {
  const below = spacingBelow(marks);
  const last = marks[marks.length - 1];
  const value = lowestLabel - (surfaceY - last.cy) / below;
  return Math.round(Math.max(0, value) * 10) / 10;
}

/**
 * Cela slika (uspravna) -> predlog litara.
 * @returns {null | { marks, surfaceY, lowestLabel, value, confidence, problems }}
 */
export function readSpill(rgba, w, h, { lowestLabel } = {}) {
  const marks = findMarks(rgba, w, h);
  if (!marks.length) return null;
  const surfaceY = findSurface(rgba, w, h, marks);
  if (surfaceY == null) {
    // jedna mrlja bez nivoa ispod nje nije dokaz da je ovo kanta
    if (marks.length < 2) return null;
    return { marks, surfaceY: null, lowestLabel: null, value: null, confidence: 0, problems: ["nivo piva nije pronađen"] };
  }
  const guess = TOP_MARK - (marks.length - 1);
  const label = lowestLabel ?? Math.max(1, guess);
  const value = spillLiters(label, marks, surfaceY);
  const problems = marks.length === 1 ? [ONE_MARK_PROBLEM] : [];
  if (lowestLabel == null && guess < 1) problems.push("previše oznaka");
  const fraction = (surfaceY - marks[marks.length - 1].cy) / spacingBelow(marks);
  if (fraction > 1.05) problems.push("nivo je daleko ispod oznake");
  return { marks, surfaceY, lowestLabel: label, value, confidence: SPILL_CAP, problems };
}
