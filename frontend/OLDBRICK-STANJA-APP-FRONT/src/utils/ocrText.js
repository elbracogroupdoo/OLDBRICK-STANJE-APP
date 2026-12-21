// Obrada teksta procitanog sa slike (task 032, probni skener).

// Sredjuje OCR izlaz: bez praznih redova i visestrukih razmaka
export function cleanOcrText(text) {
  if (typeof text !== "string") return "";
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter((line) => line.length > 0)
    .join("\n");
}

// Svi brojevi iz teksta, redom. Zarez ili tacka su decimalni separator ("12,5" -> 12.5).
// Ovo ce kasnije sluziti za citanje vage.
export function extractNumbers(text) {
  if (typeof text !== "string") return [];
  const matches = text.match(/-?\d+(?:[.,]\d+)?/g) || [];
  return matches.map((m) => Number(m.replace(",", "."))).filter((n) => Number.isFinite(n));
}
