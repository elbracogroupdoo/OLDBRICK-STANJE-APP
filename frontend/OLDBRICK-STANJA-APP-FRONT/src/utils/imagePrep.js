// Priprema slike pre OCR-a (task 032). Funkcije rade nad nizovima, bez DOM-a, da bi mogle da se testiraju.

// Dimenzije koje staju u `max` piksela po duzoj strani (slika se samo smanjuje, ne uvecava)
export function fitSize(width, height, max) {
  const longest = Math.max(width, height);
  if (!longest || longest <= max) return { width, height };
  const scale = max / longest;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

// Gde je slika vw x vh prikazana sa object-contain u elementu cw x ch (umanjena i centrirana)
export function containRect(cw, ch, vw, vh) {
  const scale = Math.min(cw / vw, ch / vh);
  if (!scale || !Number.isFinite(scale)) return { left: 0, top: 0, width: cw, height: ch };
  const width = vw * scale;
  const height = vh * scale;
  return { left: (cw - width) / 2, top: (ch - height) / 2, width, height };
}

// Okvir za nisanjenje (pravougaonik na ekranu) -> isti deo u pikselima kamere.
// Video je prikazan sa object-contain: umanjen da stane i centriran (crne trake sa strane).
// box = { left, top, width, height } (getBoundingClientRect); vw/vh = videoWidth/videoHeight.
export function guideToVideoRect(videoBox, guideBox, vw, vh) {
  const scale = Math.min(videoBox.width / vw, videoBox.height / vh);
  if (!scale || !Number.isFinite(scale)) return { x: 0, y: 0, width: vw, height: vh };
  const offX = videoBox.left + (videoBox.width - vw * scale) / 2;
  const offY = videoBox.top + (videoBox.height - vh * scale) / 2;
  const x1 = Math.max(0, Math.min(vw, (guideBox.left - offX) / scale));
  const y1 = Math.max(0, Math.min(vh, (guideBox.top - offY) / scale));
  const x2 = Math.max(0, Math.min(vw, (guideBox.left + guideBox.width - offX) / scale));
  const y2 = Math.max(0, Math.min(vh, (guideBox.top + guideBox.height - offY) / scale));
  if (x2 - x1 < 1 || y2 - y1 < 1) return { x: 0, y: 0, width: vw, height: vh };
  return { x: Math.round(x1), y: Math.round(y1), width: Math.round(x2 - x1), height: Math.round(y2 - y1) };
}

// RGBA piksele (Uint8ClampedArray iz canvas-a) pretvara u sive i rasteze kontrast:
// najtamnijih ~2% postaje crno, najsvetlijih ~2% belo. Menja niz na licu mesta.
export function grayscaleStretch(data) {
  const count = data.length / 4;
  if (count === 0) return data;

  const gray = new Uint8ClampedArray(count);
  const histogram = new Array(256).fill(0);
  for (let i = 0; i < count; i++) {
    const p = i * 4;
    const g = Math.round(0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]);
    gray[i] = g;
    histogram[g]++;
  }

  const cut = Math.floor(count * 0.02);
  let low = 0;
  for (let seen = 0; low < 255; low++) {
    seen += histogram[low];
    if (seen > cut) break;
  }
  let high = 255;
  for (let seen = 0; high > 0; high--) {
    seen += histogram[high];
    if (seen > cut) break;
  }
  const range = high - low;

  for (let i = 0; i < count; i++) {
    const v = range > 0 ? ((gray[i] - low) * 255) / range : gray[i];
    const p = i * 4;
    data[p] = data[p + 1] = data[p + 2] = v; // Uint8ClampedArray sam ogranici na 0..255
  }
  return data;
}

// ---- Izdvajanje tinte (task 032): rukom pisan broj na papiru sa linijama ----
// Mask: Uint8Array w*h, 1 = tinta, 0 = papir.

// RGBA -> sive vrednosti 0..255
export function toGray(data) {
  const count = data.length / 4;
  const gray = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const p = i * 4;
    gray[i] = Math.round(0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]);
  }
  return gray;
}

// Tamna pozadina = svetle cifre (LED displej, ekran), pa extractDigits treba obrnuti boje.
// Medijana osvetljenosti ispod 110: papir je u probi bio 149-182, tamni ekran/tastatura 38-97.
// (Biranje "sigurnijeg" od dva citanja je gresilo: lazna "1" sa 97% je pobedila "5281,45", task 032.)
export function isDarkBackground(rgba) {
  const gray = toGray(rgba);
  const hist = new Uint32Array(256);
  for (const g of gray) hist[g]++;
  let seen = 0;
  for (let v = 0; v < 256; v++) {
    seen += hist[v];
    if (seen * 2 >= gray.length) return v < 110;
  }
  return false;
}

// Tinta = piksel tamniji od proseka okoline za `ratio` (Bradley). Radi i kad je papir
// neravnomerno osvetljen (senka sa jedne strane), za razliku od jednog praga za celu sliku.
export function adaptiveInkMask(gray, w, h, radius = 15, ratio = 0.15) {
  const integral = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let rowSum = 0;
    for (let x = 0; x < w; x++) {
      rowSum += gray[y * w + x];
      integral[(y + 1) * (w + 1) + x + 1] = integral[y * (w + 1) + x + 1] + rowSum;
    }
  }
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y1 = Math.max(0, y - radius);
    const y2 = Math.min(h - 1, y + radius);
    for (let x = 0; x < w; x++) {
      const x1 = Math.max(0, x - radius);
      const x2 = Math.min(w - 1, x + radius);
      const area = (x2 - x1 + 1) * (y2 - y1 + 1);
      const sum =
        integral[(y2 + 1) * (w + 1) + x2 + 1] -
        integral[y1 * (w + 1) + x2 + 1] -
        integral[(y2 + 1) * (w + 1) + x1] +
        integral[y1 * (w + 1) + x1];
      if (gray[y * w + x] * area < sum * (1 - ratio)) mask[y * w + x] = 1;
    }
  }
  return mask;
}

// Brise duge (skoro) vodoravne linije: linije sveske, ivica papira, ivica displeja.
// Kolone se grupisu po STEP piksela; piksel je deo linije ako kroz njegovu grupu prolazi put
// tinte dug bar `minLen` piksela, a put sme da se pomeri za 1 red po grupi (nagib do ~7°,
// linija na slici nikad nije savrseno ravna). Kosi potezi cifara su strmiji, pa ne "produzavaju"
// liniju; cifre su i mnogo uze od `minLen`.
const LINE_STEP = 8;

export function removeLongLines(mask, w, h, minLen) {
  const bw = Math.ceil(w / LINE_STEP);
  const pooled = new Uint8Array(bw * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) pooled[y * bw + ((x / LINE_STEP) | 0)] = 1;

  const left = new Uint16Array(bw * h);
  const right = new Uint16Array(bw * h);
  for (let bx = 0; bx < bw; bx++) {
    for (let y = 0; y < h; y++) {
      const i = y * bw + bx;
      if (!pooled[i]) continue;
      let best = 0;
      if (bx > 0) {
        for (let dy = -1; dy <= 1; dy++) {
          const yy = y + dy;
          if (yy >= 0 && yy < h && left[yy * bw + bx - 1] > best) best = left[yy * bw + bx - 1];
        }
      }
      left[i] = best + 1;
    }
  }
  for (let bx = bw - 1; bx >= 0; bx--) {
    for (let y = 0; y < h; y++) {
      const i = y * bw + bx;
      if (!pooled[i]) continue;
      let best = 0;
      if (bx < bw - 1) {
        for (let dy = -1; dy <= 1; dy++) {
          const yy = y + dy;
          if (yy >= 0 && yy < h && right[yy * bw + bx + 1] > best) best = right[yy * bw + bx + 1];
        }
      }
      right[i] = best + 1;
    }
  }
  const minGroups = Math.ceil(minLen / LINE_STEP);
  const line = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const b = y * bw + ((x / LINE_STEP) | 0);
      if (mask[y * w + x] && left[b] + right[b] - 1 >= minGroups) line[y * w + x] = 1;
    }
  }

  // Gde potez cifre prelazi preko linije (tinta i iznad i ispod), taj deo linije ostaje,
  // inace bi npr. "8" kroz koju prolazi linija bila presecena.
  const strokeAt = (x, y) => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x] && !line[y * w + x];
  const strokeNear = (x, y1, y2) => {
    for (let y = y1; y <= y2; y++) for (let dx = -1; dx <= 1; dx++) if (strokeAt(x + dx, y)) return true;
    return false;
  };
  const out = new Uint8Array(mask);
  for (let x = 0; x < w; x++) {
    let y = 0;
    while (y < h) {
      if (!line[y * w + x]) {
        y++;
        continue;
      }
      const y0 = y;
      while (y < h && line[y * w + x]) y++;
      const y1 = y - 1;
      const crossing = strokeNear(x, y0 - 2, y0 - 1) && strokeNear(x, y1 + 1, y1 + 2);
      if (!crossing) for (let yy = y0; yy <= y1; yy++) out[yy * w + x] = 0;
    }
  }
  return out;
}

// Isto kao removeLongLines, ali za uspravne linije (ivica papira ili displeja)
export function removeLongVerticalLines(mask, w, h, minLen) {
  const t = transpose(mask, w, h);
  return transpose(removeLongLines(t, h, w, minLen), h, w);
}

function transpose(mask, w, h) {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[x * h + y] = mask[y * w + x];
  return out;
}

// Brise sitne mrlje (grupe tinte manje od `minPixels`) i, uz dropEdge, sve sto dodiruje ivicu
// slike (ostaci ivice papira, prsti, senke). Broj je u sredini okvira i ne dodiruje ivicu.
export function removeSpecks(mask, w, h, minPixels, dropEdge = false) {
  const out = new Uint8Array(mask);
  const seen = new Uint8Array(w * h);
  const stack = [];
  const group = [];
  for (let start = 0; start < w * h; start++) {
    if (!out[start] || seen[start]) continue;
    stack.length = 0;
    group.length = 0;
    stack.push(start);
    seen[start] = 1;
    let touchesEdge = false;
    while (stack.length) {
      const i = stack.pop();
      group.push(i);
      const x = i % w;
      const y = (i - x) / w;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) touchesEdge = true;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const n = ny * w + nx;
          if (out[n] && !seen[n]) {
            seen[n] = 1;
            stack.push(n);
          }
        }
      }
    }
    if (group.length < minPixels || (dropEdge && touchesEdge)) for (const i of group) out[i] = 0;
  }
  return out;
}

// Podebljava tintu za `r` piksela (tanka hemijska -> deblji potez, lakse za OCR)
export function thicken(mask, w, h, r = 1) {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!mask[y * w + x]) continue;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < w && ny < h) out[ny * w + nx] = 1;
        }
      }
    }
  }
  return out;
}

// Pravougaonik oko sve tinte, ili null ako tinte nema
export function inkBounds(mask, w, h) {
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!mask[y * w + x]) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  return maxX < 0 ? null : { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

// Isecak maske skaliran na visinu `targetH` (najblizi sused), sa belim rubom `pad`
export function scaleMaskBox(mask, w, box, targetH, pad) {
  const s = targetH / box.height;
  const sw = Math.max(1, Math.round(box.width * s));
  const ow = sw + pad * 2;
  const oh = targetH + pad * 2;
  const out = new Uint8Array(ow * oh);
  for (let y = 0; y < targetH; y++) {
    const sy = box.y + Math.min(box.height - 1, Math.floor(y / s));
    for (let x = 0; x < sw; x++) {
      const sx = box.x + Math.min(box.width - 1, Math.floor(x / s));
      if (mask[sy * w + sx]) out[(y + pad) * ow + x + pad] = 1;
    }
  }
  return { mask: out, width: ow, height: oh };
}

// Ceo postupak za broj u okviru (proveren na slici sa telefona, task 032):
// tinta -> bez uspravnih i vodoravnih linija -> bez mrlja i onoga sto dodiruje ivicu ->
// isecak oko tinte, cifre visine DIGIT_H px. Vraca null ako u okviru nema tinte.
// invert: svetle cifre na tamnom (displej, ekran) — boje se obrnu pa je postupak isti.
export const DIGIT_H = 56;

export function extractDigits(rgba, w, h, invert = false) {
  const gray = toGray(rgba);
  if (invert) for (let i = 0; i < gray.length; i++) gray[i] = 255 - gray[i];
  const ink = adaptiveInkMask(gray, w, h, 15, 0.15);
  const noV = removeLongVerticalLines(ink, w, h, Math.round(h * 0.6));
  const noLines = removeLongLines(noV, w, h, Math.round(w * 0.35));
  const minSpeck = Math.max(10, Math.round(w * h * 0.00012));
  const clean = removeSpecks(noLines, w, h, minSpeck, true);
  const box = inkBounds(clean, w, h);
  if (!box) return null;
  return scaleMaskBox(clean, w, box, DIGIT_H, Math.round(DIGIT_H * 0.4));
}
