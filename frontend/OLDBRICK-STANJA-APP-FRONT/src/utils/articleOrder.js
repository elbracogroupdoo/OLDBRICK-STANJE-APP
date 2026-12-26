// Redosled piva kao u dnevnom unosu (SaveDailyReportStates). Piva kojih nema na listi idu na kraj.
// Isti spisak postoji i u SaveDailyReportStates, AddQuantityBatch i ReportDetails.
export const ARTICLE_ORDER = [
  "Stara cigla svetla",
  "Stara cigla IPA",
  "Haineken",
  "Paulaner svetli",
  "Paulaner psenica",
  "Kozel tamno",
  "Blank",
  "Tuborg",
  "Lav",
  "Kafa",
];

export function sortByArticleOrder(beers) {
  return [...beers].sort((a, b) => {
    const ia = ARTICLE_ORDER.indexOf(a.nazivPiva);
    const ib = ARTICLE_ORDER.indexOf(b.nazivPiva);
    if (ia === -1 && ib === -1) return 0;
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });
}
