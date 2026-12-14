// Task 029: cita "exp" iz JWT-a (bez provere potpisa, to radi backend),
// da istekao token odmah vodi na prijavu umesto poruke "Sesija je istekla" na Analitici.

function base64UrlDecode(part) {
  var base64 = part.replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4 !== 0) base64 += "=";
  return atob(base64);
}

// Vraca exp u milisekundama ili null ako token nije citljiv / nema exp.
export function tokenExpiresAt(token) {
  if (!token || typeof token !== "string") return null;
  var parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    var payload = JSON.parse(base64UrlDecode(parts[1]));
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

// Necitljiv token ne smatramo isteklim; o njemu odlucuje backend (401).
export function isTokenExpired(token, now = Date.now()) {
  var expiresAt = tokenExpiresAt(token);
  return expiresAt !== null && expiresAt <= now;
}
