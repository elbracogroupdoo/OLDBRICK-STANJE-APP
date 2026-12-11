import test from "node:test";
import assert from "node:assert/strict";
import {
  ringProgress,
  RING_MIN_MS,
  RING_FINISH_MS,
  RING_CAP,
  saveRingProgress,
  SAVE_EXPECTED_MS,
  SAVE_LINEAR_CAP,
  SAVE_MIN_MS,
  SAVE_FINISH_MS,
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

// ---------- krug pri cuvanju (027) ----------

test("cuvanje: dok traje raste ravnomerno (linearno), ne zakuca na 90", () => {
  assert.equal(saveRingProgress(0, null).progress, 0);
  const q = saveRingProgress(SAVE_EXPECTED_MS / 4, null).progress;
  const h = saveRingProgress(SAVE_EXPECTED_MS / 2, null).progress;
  assert.ok(Math.abs(h - 2 * q) < 1e-9, "linearno do ocekivanog vremena");
  assert.ok(Math.abs(saveRingProgress(SAVE_EXPECTED_MS, null).progress - SAVE_LINEAR_CAP) < 1e-9);
});

test("cuvanje: ako server kasni, krug i dalje puzi ali ne stigne do 100", () => {
  const a = saveRingProgress(SAVE_EXPECTED_MS + 2000, null).progress;
  const b = saveRingProgress(SAVE_EXPECTED_MS + 6000, null).progress;
  const c = saveRingProgress(120000, null);
  assert.ok(b > a && a > SAVE_LINEAR_CAP);
  assert.ok(c.progress < 100);
  assert.equal(c.finished, false);
});

test("cuvanje: brz odgovor i dalje traje bar SAVE_MIN_MS", () => {
  const done = 200;
  assert.equal(saveRingProgress(SAVE_MIN_MS - 1, done).finished, false);
  const end = saveRingProgress(SAVE_MIN_MS, done);
  assert.equal(end.progress, 100);
  assert.equal(end.finished, true);
});

test("cuvanje: spor odgovor se dopuni za SAVE_FINISH_MS", () => {
  const done = 5000;
  assert.equal(saveRingProgress(done + SAVE_FINISH_MS - 1, done).finished, false);
  assert.equal(saveRingProgress(done + SAVE_FINISH_MS, done).progress, 100);
});

test("cuvanje: nikad ne ide unazad", () => {
  for (const done of [100, 1500, 3000, 7000]) {
    let prev = -1;
    for (let t = 0; t <= 9000; t += 10) {
      const p = saveRingProgress(t, done).progress;
      assert.ok(p >= prev, `done=${done} pao na t=${t}`);
      prev = p;
    }
  }
});
