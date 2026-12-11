import test from "node:test";
import assert from "node:assert/strict";
import {
  ringProgress,
  RING_MIN_MS,
  RING_FINISH_MS,
  RING_CAP,
} from "./ringProgress.js";

test("pocinje od 0", () => {
  assert.equal(ringProgress(0, null).progress, 0);
});

test("dok se ceka raste, ali ne prelazi granicu i ne zavrsava se", () => {
  const a = ringProgress(200, null).progress;
  const b = ringProgress(800, null).progress;
  const c = ringProgress(60000, null);
  assert.ok(a > 0 && b > a);
  assert.ok(c.progress <= RING_CAP);
  assert.equal(c.finished, false);
});

test("brz odgovor: kruzic i dalje traje bar minimalno vreme", () => {
  const done = 50;
  assert.equal(ringProgress(RING_MIN_MS - 1, done).finished, false);
  assert.ok(ringProgress(RING_MIN_MS - 1, done).progress < 100);
  const end = ringProgress(RING_MIN_MS + RING_FINISH_MS, done);
  assert.equal(end.progress, 100);
  assert.equal(end.finished, true);
});

test("spor odgovor: dopunjava se do 100 posle odgovora", () => {
  const done = 3000;
  const before = ringProgress(2999, done);
  assert.equal(before.finished, false);
  const mid = ringProgress(done + RING_FINISH_MS / 2, done).progress;
  assert.ok(mid > before.progress && mid < 100);
  assert.equal(ringProgress(done + RING_FINISH_MS, done).progress, 100);
});

test("nikad ne ide unazad", () => {
  const done = 400;
  let prev = -1;
  for (let t = 0; t <= 1500; t += 10) {
    const p = ringProgress(t, done).progress;
    assert.ok(p >= prev, `pao na t=${t}`);
    prev = p;
  }
});
