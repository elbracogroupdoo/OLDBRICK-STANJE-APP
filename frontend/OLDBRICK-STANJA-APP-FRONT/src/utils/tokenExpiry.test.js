/* global Buffer */
import test from "node:test";
import assert from "node:assert/strict";
import { isTokenExpired, tokenExpiresAt } from "./tokenExpiry.js";

function makeToken(payload) {
  var enc = (obj) =>
    Buffer.from(JSON.stringify(obj)).toString("base64url");
  return enc({ alg: "HS256", typ: "JWT" }) + "." + enc(payload) + ".potpis";
}

var NOW = Date.UTC(2026, 11, 14, 12, 0, 0);

test("cita exp u milisekundama", () => {
  var token = makeToken({ sub: "1", exp: NOW / 1000 + 60 });
  assert.equal(tokenExpiresAt(token), NOW + 60000);
});

test("token koji jos vazi nije istekao", () => {
  var token = makeToken({ exp: NOW / 1000 + 365 * 24 * 3600 });
  assert.equal(isTokenExpired(token, NOW), false);
});

test("istekao token (npr. stari od 2 sata) je istekao", () => {
  var token = makeToken({ exp: NOW / 1000 - 1 });
  assert.equal(isTokenExpired(token, NOW), true);
});

test("token sa exp = trenutak izdavanja (ExpireMinutes = 0) je istekao", () => {
  var token = makeToken({ exp: NOW / 1000 });
  assert.equal(isTokenExpired(token, NOW), true);
});

test("base64url znakovi (- i _) i payload bez paddinga se citaju", () => {
  var token = makeToken({ name: "šđčćž??>>", exp: NOW / 1000 + 10 });
  assert.equal(tokenExpiresAt(token), NOW + 10000);
});

test("necitljiv token ili token bez exp nije 'istekao' (odlucuje backend)", () => {
  assert.equal(isTokenExpired("nije-jwt", NOW), false);
  assert.equal(isTokenExpired("a.b.c", NOW), false);
  assert.equal(isTokenExpired(makeToken({ sub: "1" }), NOW), false);
  assert.equal(isTokenExpired(null, NOW), false);
});
