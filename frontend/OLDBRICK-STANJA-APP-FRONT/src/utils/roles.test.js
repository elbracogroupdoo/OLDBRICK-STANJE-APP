/* global Buffer */
import test from "node:test";
import assert from "node:assert/strict";
import { canAccess, homeForRole, isKonobarPath, loginRedirect, tokenRole } from "./roles.js";

function makeToken(payload) {
  var enc = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");
  return enc({ alg: "HS256", typ: "JWT" }) + "." + enc(payload) + ".potpis";
}

test("cita ulogu iz 'role' claim-a (kako je pise backend)", () => {
  assert.equal(tokenRole(makeToken({ sub: "1", role: "ADMIN" })), "ADMIN");
  assert.equal(tokenRole(makeToken({ sub: "2", role: "USER" })), "USER");
});

test("cita i dugi .NET naziv claim-a i mala slova", () => {
  var claim = "http://schemas.microsoft.com/ws/2008/06/identity/claims/role";
  assert.equal(tokenRole(makeToken({ [claim]: "user" })), "USER");
});

test("vise uloga: ADMIN ima prednost", () => {
  assert.equal(tokenRole(makeToken({ role: ["USER", "ADMIN"] })), "ADMIN");
});

test("necitljiv token ili token bez uloge -> null", () => {
  assert.equal(tokenRole(null), null);
  assert.equal(tokenRole("nije-jwt"), null);
  assert.equal(tokenRole(makeToken({ sub: "1" })), null);
});

test("pocetna stranica: admin '/', konobar i nepoznato '/konobar'", () => {
  assert.equal(homeForRole("ADMIN"), "/");
  assert.equal(homeForRole("USER"), "/konobar");
  assert.equal(homeForRole(null), "/konobar");
});

test("konobarske putanje", () => {
  assert.equal(isKonobarPath("/konobar"), true);
  assert.equal(isKonobarPath("/konobar/slikaj"), true);
  assert.equal(isKonobarPath("/konobari"), false);
  assert.equal(isKonobarPath("/"), false);
});

test("pristup ruti po ulozi", () => {
  assert.equal(canAccess("ADMIN", ["ADMIN"]), true);
  assert.equal(canAccess("USER", ["ADMIN"]), false);
  assert.equal(canAccess(null, ["ADMIN"]), false);
  assert.equal(canAccess("USER", ["USER", "ADMIN"]), true);
  assert.equal(canAccess("USER", undefined), true);
});

test("posle prijave: admin se vraca gde je krenuo", () => {
  assert.equal(loginRedirect("ADMIN", "/all-reports"), "/all-reports");
  assert.equal(loginRedirect("ADMIN", undefined), "/");
  assert.equal(loginRedirect("ADMIN", "/login"), "/");
});

test("posle prijave: konobar nikad ne ide na admin stranicu", () => {
  assert.equal(loginRedirect("USER", "/all-reports"), "/konobar");
  assert.equal(loginRedirect("USER", "/"), "/konobar");
  assert.equal(loginRedirect("USER", "/konobar/slikaj"), "/konobar/slikaj");
  assert.equal(loginRedirect("USER", "https://zlo.com"), "/konobar");
});
