// Trening male CNN za rukom pisane cifre (MNIST), cist JS bez biblioteka (task 032).
// Rezultat je src/utils/digitModel.json koji koristi src/utils/digitReader.js.
//
// MNIST (4 .gz fajla) preuzeti u jedan folder, npr. sa
//   https://storage.googleapis.com/cvdf-datasets/mnist/{train,t10k}-{images-idx3,labels-idx1}-ubyte.gz
// pa:  node scripts/train-digit-model.mjs <mnistFolder> src/utils/digitModel.json 6
// (~1 min po epohi; opciono C1/C2/H za velicinu mreze, ELASTIC=1, SEED)
import fs from "node:fs";
import zlib from "node:zlib";

const [, , dir, outFile, epochsArg] = process.argv;
const EPOCHS = Number(epochsArg || 6);

function readImages(f) {
  const b = zlib.gunzipSync(fs.readFileSync(f));
  return { n: b.readUInt32BE(4), data: b.subarray(16) };
}
function readLabels(f) {
  return zlib.gunzipSync(fs.readFileSync(f)).subarray(8);
}
const train = readImages(dir + "/train-images-idx3-ubyte.gz");
const trainY = readLabels(dir + "/train-labels-idx1-ubyte.gz");
const test = readImages(dir + "/t10k-images-idx3-ubyte.gz");
const testY = readLabels(dir + "/t10k-labels-idx1-ubyte.gz");

// Arhitektura: conv5x5(C1) relu pool2 -> conv5x5(C2) relu pool2 -> fc(H) relu -> fc(10)
const C1 = Number(process.env.C1 || 8), C2 = Number(process.env.C2 || 16), H = Number(process.env.H || 64);
const ELASTIC = process.env.ELASTIC === "1";
const shapes = {
  w1: C1 * 25, b1: C1,
  w2: C2 * C1 * 25, b2: C2,
  w3: H * C2 * 16, b3: H,
  w4: 10 * H, b4: 10,
};
const fanIn = { w1: 25, w2: C1 * 25, w3: C2 * 16, w4: H };

let seed = Number(process.env.SEED || 12345);
function rand() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}
function randn() {
  return Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand());
}

const P = {}, G = {}, M = {}, V = {};
for (const k in shapes) {
  P[k] = new Float32Array(shapes[k]);
  G[k] = new Float32Array(shapes[k]);
  M[k] = new Float32Array(shapes[k]);
  V[k] = new Float32Array(shapes[k]);
  if (fanIn[k]) {
    const s = Math.sqrt(2 / fanIn[k]);
    for (let i = 0; i < P[k].length; i++) P[k][i] = randn() * s;
  }
}

// Bafere alociramo jednom
const a1 = new Float32Array(C1 * 576), p1 = new Float32Array(C1 * 144), i1 = new Int32Array(C1 * 144);
const a2 = new Float32Array(C2 * 64), p2 = new Float32Array(C2 * 16), i2 = new Int32Array(C2 * 16);
const hh = new Float32Array(H), z = new Float32Array(10);
const dz = new Float32Array(10), dh = new Float32Array(H), dp2 = new Float32Array(C2 * 16);
const da2 = new Float32Array(C2 * 64), dp1 = new Float32Array(C1 * 144), da1 = new Float32Array(C1 * 576);

function forward(x) {
  const { w1, b1, w2, b2, w3, b3, w4, b4 } = P;
  for (let c = 0; c < C1; c++)
    for (let y = 0; y < 24; y++)
      for (let xx = 0; xx < 24; xx++) {
        let s = b1[c];
        for (let ky = 0; ky < 5; ky++) {
          const row = (y + ky) * 28 + xx, wr = c * 25 + ky * 5;
          for (let kx = 0; kx < 5; kx++) s += w1[wr + kx] * x[row + kx];
        }
        a1[c * 576 + y * 24 + xx] = s > 0 ? s : 0;
      }
  for (let c = 0; c < C1; c++)
    for (let y = 0; y < 12; y++)
      for (let xx = 0; xx < 12; xx++) {
        let best = -1, bi = 0;
        for (let dy = 0; dy < 2; dy++)
          for (let dx = 0; dx < 2; dx++) {
            const j = c * 576 + (2 * y + dy) * 24 + 2 * xx + dx;
            if (a1[j] > best) { best = a1[j]; bi = j; }
          }
        p1[c * 144 + y * 12 + xx] = best;
        i1[c * 144 + y * 12 + xx] = bi;
      }
  for (let o = 0; o < C2; o++)
    for (let y = 0; y < 8; y++)
      for (let xx = 0; xx < 8; xx++) {
        let s = b2[o];
        for (let c = 0; c < C1; c++)
          for (let ky = 0; ky < 5; ky++) {
            const row = c * 144 + (y + ky) * 12 + xx, wr = ((o * C1 + c) * 5 + ky) * 5;
            for (let kx = 0; kx < 5; kx++) s += w2[wr + kx] * p1[row + kx];
          }
        a2[o * 64 + y * 8 + xx] = s > 0 ? s : 0;
      }
  for (let c = 0; c < C2; c++)
    for (let y = 0; y < 4; y++)
      for (let xx = 0; xx < 4; xx++) {
        let best = -1, bi = 0;
        for (let dy = 0; dy < 2; dy++)
          for (let dx = 0; dx < 2; dx++) {
            const j = c * 64 + (2 * y + dy) * 8 + 2 * xx + dx;
            if (a2[j] > best) { best = a2[j]; bi = j; }
          }
        p2[c * 16 + y * 4 + xx] = best;
        i2[c * 16 + y * 4 + xx] = bi;
      }
  for (let j = 0; j < H; j++) {
    let s = b3[j];
    for (let i = 0; i < 256; i++) s += w3[j * 256 + i] * p2[i];
    hh[j] = s > 0 ? s : 0;
  }
  let mx = -Infinity;
  for (let k = 0; k < 10; k++) {
    let s = b4[k];
    for (let j = 0; j < H; j++) s += w4[k * H + j] * hh[j];
    z[k] = s;
    if (s > mx) mx = s;
  }
  let sum = 0;
  for (let k = 0; k < 10; k++) { z[k] = Math.exp(z[k] - mx); sum += z[k]; }
  for (let k = 0; k < 10; k++) z[k] /= sum;
  return z;
}

function backward(x, label) {
  const { w2, w3, w4 } = P;
  for (let k = 0; k < 10; k++) dz[k] = z[k] - (k === label ? 1 : 0);
  dh.fill(0);
  for (let k = 0; k < 10; k++) {
    G.b4[k] += dz[k];
    for (let j = 0; j < H; j++) {
      G.w4[k * H + j] += dz[k] * hh[j];
      dh[j] += w4[k * H + j] * dz[k];
    }
  }
  dp2.fill(0);
  for (let j = 0; j < H; j++) {
    if (hh[j] <= 0) continue;
    const g = dh[j];
    G.b3[j] += g;
    for (let i = 0; i < 256; i++) {
      G.w3[j * 256 + i] += g * p2[i];
      dp2[i] += w3[j * 256 + i] * g;
    }
  }
  da2.fill(0);
  for (let i = 0; i < 256; i++) if (a2[i2[i]] > 0) da2[i2[i]] = dp2[i];
  dp1.fill(0);
  for (let o = 0; o < C2; o++)
    for (let y = 0; y < 8; y++)
      for (let xx = 0; xx < 8; xx++) {
        const g = da2[o * 64 + y * 8 + xx];
        if (g === 0) continue;
        G.b2[o] += g;
        for (let c = 0; c < C1; c++)
          for (let ky = 0; ky < 5; ky++) {
            const row = c * 144 + (y + ky) * 12 + xx, wr = ((o * C1 + c) * 5 + ky) * 5;
            for (let kx = 0; kx < 5; kx++) {
              G.w2[wr + kx] += g * p1[row + kx];
              dp1[row + kx] += w2[wr + kx] * g;
            }
          }
      }
  da1.fill(0);
  for (let i = 0; i < C1 * 144; i++) if (a1[i1[i]] > 0) da1[i1[i]] = dp1[i];
  for (let c = 0; c < C1; c++)
    for (let y = 0; y < 24; y++)
      for (let xx = 0; xx < 24; xx++) {
        const g = da1[c * 576 + y * 24 + xx];
        if (g === 0) continue;
        G.b1[c] += g;
        for (let ky = 0; ky < 5; ky++) {
          const row = (y + ky) * 28 + xx, wr = c * 25 + ky * 5;
          for (let kx = 0; kx < 5; kx++) G.w1[wr + kx] += g * x[row + kx];
        }
      }
}

let step = 0;
function adam(lr, batch) {
  step++;
  const b1 = 0.9, b2 = 0.999, eps = 1e-8;
  const c1 = 1 - Math.pow(b1, step), c2 = 1 - Math.pow(b2, step);
  for (const k in P) {
    const p = P[k], g = G[k], m = M[k], v = V[k];
    for (let i = 0; i < p.length; i++) {
      const gi = g[i] / batch;
      m[i] = b1 * m[i] + (1 - b1) * gi;
      v[i] = b2 * v[i] + (1 - b2) * gi * gi;
      p[i] -= (lr * (m[i] / c1)) / (Math.sqrt(v[i] / c2) + eps);
      g[i] = 0;
    }
  }
}

// Augmentacija: rotacija, skala, smicanje, pomeraj + deblji/tanji potez
const tmp = new Float32Array(784), xbuf = new Float32Array(784);
// Granice tinte u tmp i sirina poteza (prosek po redovima u sredini)
function inkInfo() {
  let top = -1, bottom = -1;
  for (let y = 0; y < 28; y++)
    for (let x = 0; x < 28; x++)
      if (tmp[y * 28 + x] > 0.5) {
        if (top < 0) top = y;
        bottom = y;
      }
  if (top < 0) return null;
  let sum = 0, rows = 0;
  for (let y = top + Math.floor((bottom - top) / 3); y <= bottom - Math.floor((bottom - top) / 3); y++) {
    let c = 0;
    for (let x = 0; x < 28; x++) if (tmp[y * 28 + x] > 0.5) c++;
    if (c) { sum += c; rows++; }
  }
  return { top, bottom, stroke: rows ? Math.min(4, sum / rows) : 2 };
}
function rowCenter(y) {
  let s = 0, n = 0;
  for (let x = 0; x < 28; x++) {
    const v = tmp[y * 28 + x];
    if (v > 0.5) { s += x * v; n += v; }
  }
  return n ? s / n : 14;
}
// Debela linija (anti-aliasing) u tmp
function drawLine(x0, y0, x1, y1, radius) {
  for (let y = 0; y < 28; y++)
    for (let x = 0; x < 28; x++) {
      const dx = x1 - x0, dy = y1 - y0;
      const len2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / len2));
      const d = Math.hypot(x - (x0 + t * dx), y - (y0 + t * dy));
      const v = Math.max(0, Math.min(1, radius + 0.5 - d));
      if (v > tmp[y * 28 + x]) tmp[y * 28 + x] = v;
    }
}
function addOneFlag() {
  const info = inkInfo();
  if (!info) return;
  const h = info.bottom - info.top + 1;
  const x0 = rowCenter(info.top), y0 = info.top;
  const len = h * (0.25 + rand() * 0.25);
  const ang = ((25 + rand() * 35) * Math.PI) / 180; // ispod vodoravne, ulevo
  drawLine(x0, y0, x0 - len * Math.cos(ang), y0 + len * Math.sin(ang), info.stroke / 2);
}
function addSevenBar() {
  const info = inkInfo();
  if (!info) return;
  const h = info.bottom - info.top + 1;
  const y = info.top + h * (0.45 + rand() * 0.15);
  const x = rowCenter(Math.round(y));
  const half = h * (0.15 + rand() * 0.12);
  const tilt = (rand() - 0.5) * 2;
  drawLine(x - half, y + tilt, x + half, y - tilt, info.stroke / 2);
}

function augment(src, off, label) {
  const ang = (rand() - 0.5) * 0.45, sc = 0.8 + rand() * 0.35, sh = (rand() - 0.5) * 0.5;
  const sx = sc * (0.85 + rand() * 0.3), sy = sc;
  const tx = (rand() - 0.5) * 4, ty = (rand() - 0.5) * 4;
  const cos = Math.cos(ang), sin = Math.sin(ang);
  // A = R * [sx, sh*sx; 0, sy]
  const a = cos * sx, b = cos * sh * sx - sin * sy, c = sin * sx, d = sin * sh * sx + cos * sy;
  const det = a * d - b * c;
  const ia = d / det, ib = -b / det, ic = -c / det, id = a / det;
  // elasticno izoblicenje: glatko polje pomeraja (grubo 4x4 polje, bilinearno)
  const ex = new Float32Array(25), ey = new Float32Array(25);
  const amp = ELASTIC && rand() < 0.7 ? 2.2 : 0;
  for (let i = 0; i < 25; i++) { ex[i] = (rand() - 0.5) * 2 * amp; ey[i] = (rand() - 0.5) * 2 * amp; }
  const field = (arr, u, v) => {
    const gx = (u / 27) * 4, gy = (v / 27) * 4;
    const x0 = Math.min(3, Math.floor(gx)), y0 = Math.min(3, Math.floor(gy));
    const fx = gx - x0, fy = gy - y0;
    return arr[y0 * 5 + x0] * (1 - fx) * (1 - fy) + arr[y0 * 5 + x0 + 1] * fx * (1 - fy) +
      arr[(y0 + 1) * 5 + x0] * (1 - fx) * fy + arr[(y0 + 1) * 5 + x0 + 1] * fx * fy;
  };
  for (let v = 0; v < 28; v++)
    for (let u = 0; u < 28; u++) {
      const dx = u - 13.5 - tx + (amp ? field(ex, u, v) : 0), dy = v - 13.5 - ty + (amp ? field(ey, u, v) : 0);
      const X = ia * dx + ib * dy + 13.5, Y = ic * dx + id * dy + 13.5;
      const x0 = Math.floor(X), y0 = Math.floor(Y), fx = X - x0, fy = Y - y0;
      const px = (xx, yy) => (xx < 0 || yy < 0 || xx > 27 || yy > 27 ? 0 : src[off + yy * 28 + xx] / 255);
      tmp[v * 28 + u] =
        px(x0, y0) * (1 - fx) * (1 - fy) + px(x0 + 1, y0) * fx * (1 - fy) +
        px(x0, y0 + 1) * (1 - fx) * fy + px(x0 + 1, y0 + 1) * fx * fy;
    }
  // MNIST je americki: 1 je prosta crta, 7 bez crtice. Ovde se pise evropski,
  // pa se delu jedinica docrta "kapica", a delu sedmica crtica po sredini.
  if (label === 1 && rand() < 0.5) addOneFlag();
  if (label === 7 && rand() < 0.4) addSevenBar();
  const r = rand();
  for (let y = 0; y < 28; y++)
    for (let x = 0; x < 28; x++) {
      const i = y * 28 + x;
      let v = tmp[i];
      if (r < 0.35 || r > 0.8) {
        let mx = 0, mn = 1;
        for (const [ddx, ddy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const xx = x + ddx, yy = y + ddy;
          const n = xx < 0 || yy < 0 || xx > 27 || yy > 27 ? 0 : tmp[yy * 28 + xx];
          if (n > mx) mx = n;
          if (n < mn) mn = n;
        }
        if (r < 0.35) v = Math.max(v, mx * (r < 0.15 ? 1 : 0.6)); // deblje
        else v = Math.min(v, (v + mn) / 2 + 0.15); // tanje
      }
      xbuf[i] = v > 1 ? 1 : v;
    }
  return xbuf;
}

function evaluate() {
  let ok = 0;
  const x = new Float32Array(784);
  for (let n = 0; n < test.n; n++) {
    for (let i = 0; i < 784; i++) x[i] = test.data[n * 784 + i] / 255;
    const p = forward(x);
    let best = 0;
    for (let k = 1; k < 10; k++) if (p[k] > p[best]) best = k;
    if (best === testY[n]) ok++;
  }
  return ok / test.n;
}

const order = Array.from({ length: train.n }, (_, i) => i);
const BATCH = 32;
for (let ep = 0; ep < EPOCHS; ep++) {
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const lr = 0.002 * Math.pow(0.6, ep);
  const t0 = Date.now();
  let loss = 0;
  for (let n = 0; n < order.length; n++) {
    const idx = order[n];
    const x = augment(train.data, idx * 784, trainY[idx]);
    const p = forward(x);
    loss += -Math.log(p[trainY[idx]] + 1e-9);
    backward(x, trainY[idx]);
    if ((n + 1) % BATCH === 0) adam(lr, BATCH);
  }
  const acc = evaluate();
  console.log(`epoha ${ep + 1}: loss ${(loss / order.length).toFixed(4)}, test ${(acc * 100).toFixed(2)}%, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  const out = { arch: { C1, C2, H }, testAccuracy: acc };
  for (const k in P) out[k] = Buffer.from(P[k].buffer).toString("base64");
  fs.writeFileSync(outFile, JSON.stringify(out));
}
