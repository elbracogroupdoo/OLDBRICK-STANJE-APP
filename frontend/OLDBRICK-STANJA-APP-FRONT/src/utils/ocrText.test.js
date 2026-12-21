import test from "node:test";
import assert from "node:assert/strict";
import { cleanOcrText, extractNumbers } from "./ocrText.js";
import { fitSize, grayscaleStretch, guideToVideoRect } from "./imagePrep.js";

test("guideToVideoRect: okvir na ekranu -> isti deo slike kamere (object-contain)", () => {
  // Video 960x1280 prikazan u 400x800: scale 0.4167, slika 400x533, crne trake gore/dole po 133.5 px
  const video = { left: 0, top: 0, width: 400, height: 800 };
  const r = guideToVideoRect(video, { left: 24, top: 300, width: 352, height: 200 }, 960, 1280);
  assert.equal(r.x, 58); // 24 / 0.4167
  assert.equal(r.width, 845); // 352 / 0.4167
  assert.equal(r.y, 400); // (300 - 133.33) / 0.4167
  assert.equal(r.height, 480);
});

test("guideToVideoRect: okvir van slike se sece na ivice; nevazeci okvir -> cela slika", () => {
  const video = { left: 0, top: 0, width: 960, height: 1280 };
  assert.deepEqual(guideToVideoRect(video, { left: -50, top: 1200, width: 2000, height: 500 }, 960, 1280), {
    x: 0, y: 1200, width: 960, height: 80,
  });
  assert.deepEqual(guideToVideoRect(video, { left: 0, top: 0, width: 0, height: 0 }, 960, 1280), {
    x: 0, y: 0, width: 960, height: 1280,
  });
  assert.deepEqual(guideToVideoRect({ left: 0, top: 0, width: 0, height: 0 }, video, 960, 1280), {
    x: 0, y: 0, width: 960, height: 1280,
  });
});
import { dataUrlToFile } from "./lastScanImage.js";

test("dataUrlToFile: vraca fajl sa istim bajtovima i tipom; los ulaz -> null", async () => {
  const file = dataUrlToFile("data:image/png;base64,AAEC/w==", "x.png");
  assert.equal(file.type, "image/png");
  assert.equal(file.name, "x.png");
  assert.deepEqual([...new Uint8Array(await file.arrayBuffer())], [0, 1, 2, 255]);
  assert.equal(dataUrlToFile(null, "x"), null);
  assert.equal(dataUrlToFile("nije slika", "x"), null);
});

test("cleanOcrText: brise prazne redove i visak razmaka", () => {
  assert.equal(cleanOcrText("  Zdravo   svete \n\n\t\nOld  brick \r\n"), "Zdravo svete\nOld brick");
  assert.equal(cleanOcrText(undefined), "");
});

test("extractNumbers: zarez i tacka kao decimalni separator", () => {
  assert.deepEqual(extractNumbers("Vaga 12,5 kg, tara 0.75 i 30"), [12.5, 0.75, 30]);
  assert.deepEqual(extractNumbers("-3,2 kg"), [-3.2]);
  assert.deepEqual(extractNumbers("bez brojeva"), []);
  assert.deepEqual(extractNumbers(null), []);
});

test("fitSize: smanjuje samo kad je slika veca od max, cuva odnos", () => {
  assert.deepEqual(fitSize(4000, 3000, 1600), { width: 1600, height: 1200 });
  assert.deepEqual(fitSize(3000, 4000, 1600), { width: 1200, height: 1600 });
  assert.deepEqual(fitSize(800, 600, 1600), { width: 800, height: 600 });
});

test("grayscaleStretch: sivo i pun kontrast (tamno -> 0, svetlo -> 255)", () => {
  // 50 tamnosivih i 50 svetlosivih piksela, ceo raspon je samo 100..150
  const px = [];
  for (let i = 0; i < 50; i++) px.push(100, 100, 100, 255);
  for (let i = 0; i < 50; i++) px.push(150, 150, 150, 255);
  const data = new Uint8ClampedArray(px);
  grayscaleStretch(data);
  assert.deepEqual([data[0], data[1], data[2], data[3]], [0, 0, 0, 255]);
  const last = data.length - 4;
  assert.deepEqual([data[last], data[last + 1], data[last + 2]], [255, 255, 255]);
});

test("grayscaleStretch: boja postaje siva, jednobojna slika se ne kvari", () => {
  const data = new Uint8ClampedArray([255, 0, 0, 255, 255, 0, 0, 255]);
  grayscaleStretch(data);
  assert.equal(data[0], data[1]);
  assert.equal(data[1], data[2]);
  assert.equal(data[0], 76); // 0.299 * 255; ceo opseg je jedna vrednost, pa bez rastezanja
});
