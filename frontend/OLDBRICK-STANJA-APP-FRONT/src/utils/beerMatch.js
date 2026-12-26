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

// ---------- Stampani natpis sa bureta (papir pod bilo kojim uglom), task 032 ----------
//
// OCR stampanog natpisa daje komade reci ("LANE R", "ANER", "PSENICNI", "KO2¥"), ne ceo naziv.
// Zato se gleda svaka rec naziva posebno, a rec koju ima samo jedno pivo (psenica, svetli, kozel,
// ipa) vredi vise od zajednicke (paulaner, stara, cigla).

// Reci sa papira/priveska koje znace isto sto i rec u nazivu piva
const WORD_ALIASES = {
  psenica: ["psenicni", "psenicno", "weiss", "weissbier", "hefe"],
  svetla: ["svetlo"],
  svetli: ["svetlo", "hell"],
  tamno: ["tamni", "dark"],
};

// Ceste zamene OCR-a u stampanim slovima: cifra umesto slova
function lettersOnly(token) {
  return token.replace(/0/g, "o").replace(/1/g, "l").replace(/2/g, "z").replace(/5/g, "s").replace(/8/g, "b");
}

// Najduzi zajednicki niz slova (za komade reci: "aner" u "paulaner", "enicn" u "psenica")
function commonRun(a, b) {
  let best = 0;
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      let k = 0;
      while (i + k < a.length && j + k < b.length && a[i + k] === b[j + k]) k++;
      if (k > best) best = k;
    }
  }
  return best;
}

// Koliko komad teksta potvrdjuje rec naziva (0..1): cela slicna rec, ili deo reci od bar 3 slova
export function wordEvidence(token, word) {
  const forms = [word, ...(WORD_ALIASES[word] || [])];
  let best = 0;
  for (const f of forms) {
    const whole = similarity(token, f);
    if (whole >= 0.7) best = Math.max(best, whole);
    const run = commonRun(token, f);
    // komad: bar 4 slova, ili 3 kod kratke reci (koz-el, ipa); 3 slova duge reci su slucajnost
    if (run >= 4 || (run >= 3 && run >= f.length * 0.6)) best = Math.max(best, 0.9 * (run / f.length));
  }
  return best;
}

export const LABEL_MIN_SCORE = 0.35;
export const LABEL_MIN_LEAD = 0.15;

/**
 * texts (OCR stampanog natpisa, vise isecaka/okreta) -> isti oblik kao matchBeer.
 * Skor piva = zbir (potvrda reci x tezina reci) / zbir tezina; tezina = 1 / broj piva sa tom reci.
 */
export function matchPrintedLabel(texts, beers, limit = 3) {
  const list = (Array.isArray(texts) ? texts : [texts]).map(normalizeName).filter(Boolean);
  const tokens = new Set();
  for (const t of list) {
    const parts = t.split(" ").map(lettersOnly).filter((p) => p.length >= 3 || /^ipa$/.test(p));
    const raw = t.split(" ").map(lettersOnly);
    for (const p of parts) tokens.add(p);
    // OCR ume da razdvoji rec ("lane r") ili da spoji dve ("staracigla")
    for (let i = 0; i + 1 < raw.length; i++) if (raw[i] && raw[i + 1]) tokens.add(raw[i] + raw[i + 1]);
  }
  const beerWords = beers.map((b) => normalizeName(b.nazivPiva).split(" ").filter(Boolean));
  const df = new Map();
  for (const words of beerWords) for (const w of new Set(words)) df.set(w, (df.get(w) || 0) + 1);

  const scored = beers
    .map((beer, i) => {
      const words = beerWords[i];
      let sum = 0;
      let total = 0;
      for (let k = 0; k < words.length; k++) {
        const word = words[k];
        const weight = 1 / df.get(word);
        let best = 0;
        for (const t of tokens) {
          best = Math.max(best, wordEvidence(t, word));
          // spoj dve reci naziva ("stara"+"cigla") protiv jednog komada ("gyaracigia")
          if (k + 1 < words.length) best = Math.max(best, Math.min(1, wordEvidence(t, word + words[k + 1])));
        }
        sum += best * weight;
        total += weight;
      }
      return { beer, score: total ? sum / total : 0 };
    })
    .sort((a, b) => b.score - a.score);
  const [first, second] = scored;
  const sure =
    !!first && first.score >= LABEL_MIN_SCORE && first.score - (second ? second.score : 0) >= LABEL_MIN_LEAD;
  return { best: sure ? first.beer : null, candidates: scored.slice(0, limit) };
}
