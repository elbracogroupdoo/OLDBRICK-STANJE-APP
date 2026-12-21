// Procitan naziv sa papirica -> najslicnije aktivno pivo (task 032).
// OCR rukopisa je los ("Pavlaner P&emice"), ali je spisak piva mali i poznat, pa se bira
// najblizi naziv. Kad pobednik nije jasno ispred ostalih, konobar bira izmedju ponudjenih.

// Mala slova, bez kvacica (š -> s, đ -> dj), samo slova/cifre i razmaci
export function normalizeName(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/đ/g, "dj")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// Broj izmena (dodaj/obrisi/zameni slovo) da bi a postalo b
export function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

// 1 = isto, 0 = nista zajednicko
export function similarity(a, b) {
  const max = Math.max(a.length, b.length);
  return max ? 1 - levenshtein(a, b) / max : 1;
}

// Koliko procitan tekst lici na naziv piva (0..1).
// Svaka rec naziva trazi najslicniju rec u tekstu (i spoj dve susedne, jer OCR ume da razdvoji
// rec), duze reci nose vise. Uz to i poredjenje celog teksta bez razmaka.
export function nameScore(ocrText, beerName) {
  const words = normalizeName(beerName).split(" ").filter(Boolean);
  const tokens = normalizeName(ocrText).split(" ").filter(Boolean);
  if (!words.length || !tokens.length) return 0;
  const pieces = [...tokens];
  for (let i = 0; i + 1 < tokens.length; i++) pieces.push(tokens[i] + tokens[i + 1]);

  let sum = 0;
  let weight = 0;
  for (const w of words) {
    let best = 0;
    for (const p of pieces) best = Math.max(best, similarity(w, p));
    sum += best * w.length;
    weight += w.length;
  }
  const byWord = sum / weight;
  const whole = similarity(words.join(""), tokens.join(""));
  return 0.7 * byWord + 0.3 * whole;
}

export const AUTO_MIN_SCORE = 0.55; // ispod ovoga pobednik nije dovoljno slican
export const AUTO_MIN_LEAD = 0.12; // ... ili nije dovoljno ispred drugog

// texts: jedan ili vise procitanih tekstova (razne obrade iste slike); za svako pivo vazi najbolji.
// -> { best: pivo ili null (null = konobar bira), candidates: [{ beer, score }] (do `limit`) }
export function matchBeer(texts, beers, limit = 3) {
  const list = (Array.isArray(texts) ? texts : [texts]).filter((t) => normalizeName(t));
  const scored = beers
    .map((beer) => ({ beer, score: Math.max(0, ...list.map((t) => nameScore(t, beer.nazivPiva))) }))
    .sort((a, b) => b.score - a.score);
  const [first, second] = scored;
  const sure =
    !!first &&
    first.score >= AUTO_MIN_SCORE &&
    first.score - (second ? second.score : 0) >= AUTO_MIN_LEAD;
  return { best: sure ? first.beer : null, candidates: scored.slice(0, limit) };
}
