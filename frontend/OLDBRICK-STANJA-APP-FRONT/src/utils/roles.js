// Uloge iz JWT-a (task 031). ADMIN vidi postojecu aplikaciju, USER (konobar) samo /konobar.
// Ovo je samo za prikaz i preusmeravanje; pravu zastitu radi backend ([Authorize(Roles = "ADMIN")]).
import { readTokenPayload } from "./tokenExpiry.js";

export var ADMIN = "ADMIN";
export var USER = "USER";
export var KONOBAR_HOME = "/konobar";

// .NET upisuje ulogu kao "role"; duzi naziv je za slucaj da se mapiranje claim-ova promeni
var ROLE_CLAIMS = ["role", "http://schemas.microsoft.com/ws/2008/06/identity/claims/role"];

// Vraca "ADMIN", "USER" ili null (necitljiv token / nema uloge)
export function tokenRole(token) {
  var payload = readTokenPayload(token);
  if (!payload) return null;
  for (var i = 0; i < ROLE_CLAIMS.length; i++) {
    var value = payload[ROLE_CLAIMS[i]];
    if (Array.isArray(value)) value = value.includes(ADMIN) ? ADMIN : value[0];
    if (typeof value === "string" && value) return value.toUpperCase();
  }
  return null;
}

export function isKonobarPath(path) {
  return path === KONOBAR_HOME || (typeof path === "string" && path.startsWith(KONOBAR_HOME + "/"));
}

// Pocetna stranica za ulogu: admin "/", svi ostali konobarski deo
export function homeForRole(role) {
  return role === ADMIN ? "/" : KONOBAR_HOME;
}

// Da li uloga sme na rutu koja dozvoljava `allowed` uloge
export function canAccess(role, allowed) {
  if (!allowed || allowed.length === 0) return true;
  return allowed.includes(role);
}

// Gde posle prijave: nazad na trazenu stranicu ako je uloga sme da vidi, inace na svoju pocetnu
export function loginRedirect(role, from) {
  var home = homeForRole(role);
  if (typeof from !== "string" || !from.startsWith("/") || from === "/login") return home;
  if (role === ADMIN) return from;
  return isKonobarPath(from) ? from : home;
}
