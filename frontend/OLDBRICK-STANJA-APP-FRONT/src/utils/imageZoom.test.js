import { test } from "node:test";
import assert from "node:assert/strict";
import { containedRect, zoomAt } from "./imageZoom.js";

test("uspravna slika u sirokom okviru: samo srednji deo je slika", () => {
  const r = containedRect({ left: 0, top: 0, width: 800, height: 600 }, 738, 1600);
  assert.equal(Math.round(r.height), 600);
  assert.equal(Math.round(r.width), 277);
  assert.equal(Math.round(r.left), 262);
});

test("dupli klik u sredini: kliknuta tacka ostaje u sredini prozora", () => {
  const content = { left: 0, top: 0, width: 400, height: 300 };
  const z = zoomAt(content, 200, 150, { width: 400, height: 300 }, 2);
  assert.deepEqual(z, { width: 800, height: 600, scrollLeft: 200, scrollTop: 150 });
});

test("klik u uglu ili van slike: scroll ne ide van slike", () => {
  const content = { left: 100, top: 0, width: 400, height: 300 };
  const z = zoomAt(content, 10, -5, { width: 600, height: 300 }, 2);
  assert.equal(z.scrollLeft, 0);
  assert.equal(z.scrollTop, 0);
  const end = zoomAt(content, 900, 900, { width: 600, height: 300 }, 2);
  assert.equal(end.scrollLeft, 200);
  assert.equal(end.scrollTop, 300);
});
