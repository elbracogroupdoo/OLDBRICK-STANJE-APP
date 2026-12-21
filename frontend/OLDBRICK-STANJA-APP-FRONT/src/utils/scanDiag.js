// PRIVREMENA dijagnostika za probu skenera na telefonu (task 032). Ukloniti posle probe.
// Salje dogadjaje preview serveru (vite.config.js -> /__diag) samo na probnom portu 4174,
// pa se na Vercel-u nista ne salje.

const DIAG_PORT = "4174";
let installed = false;

export function diag(event, data) {
  if (typeof window === "undefined" || window.location.port !== DIAG_PORT) return;
  try {
    const body = JSON.stringify({ t: new Date().toISOString(), event, data: data || null });
    if (navigator.sendBeacon) navigator.sendBeacon("/__diag", body);
    else fetch("/__diag", { method: "POST", body, keepalive: true }).catch(() => {});
  } catch {
    // dijagnostika nikad ne sme da obori stranicu
  }
}

// Slika (isecak / obradjena) na preview server, da se vidi sta OCR zapravo dobija
export function diagImage(name, blob) {
  if (typeof window === "undefined" || window.location.port !== DIAG_PORT || !blob) return;
  fetch("/__diag-img?name=" + encodeURIComponent(name), { method: "POST", body: blob }).catch(() => {});
}

// Jednom po ucitavanju: kako je stranica ucitana i globalne greske / skrivanje taba
export function installScanDiag() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const nav = performance.getEntriesByType ? performance.getEntriesByType("navigation")[0] : null;
  diag("page-load", {
    navType: nav ? nav.type : null, // "reload" = stranica je ponovo ucitana
    wasDiscarded: document.wasDiscarded === true, // Chrome je izbacio tab iz memorije
    path: window.location.pathname,
    deviceMemory: navigator.deviceMemory || null,
    ua: navigator.userAgent,
  });
  window.addEventListener("error", (e) => diag("error", { message: e.message, src: e.filename, line: e.lineno }));
  window.addEventListener("unhandledrejection", (e) => diag("unhandledrejection", { reason: String(e.reason) }));
  document.addEventListener("visibilitychange", () => diag("visibility", { state: document.visibilityState }));
  window.addEventListener("pagehide", (e) => diag("pagehide", { persisted: e.persisted }));
}
