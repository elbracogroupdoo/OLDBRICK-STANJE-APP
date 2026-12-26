import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Camera, CircleAlert, CircleCheck, Copy, ImageUp, Loader2, ScanLine, Send } from "lucide-react";
import { btn } from "../../components/ui/buttons";
import { cleanOcrText, extractNumbers } from "../../utils/ocrText";
import { extractDigits, fitSize, grayscaleStretch, isDarkBackground, thicken } from "../../utils/imagePrep";
import { matchBeer, matchPrintedLabel } from "../../utils/beerMatch";
import { getKonobarBeers, postKonobarReading } from "../../api/konobarApi";
import {
  defaultReadingDate,
  formatDayLabel,
  formatReadingValue,
  isEdited,
  parseReadingValue,
  readingDateRange,
} from "../../utils/readingValue";
import BeerChoice from "./BeerChoice.jsx";
import { SINGLE_GUIDE, canUseLiveCamera } from "../../utils/camera";
import CameraCapture from "./CameraCapture.jsx";
import { diag, diagImage, installScanDiag } from "../../utils/scanDiag";
import { loadLastImage, saveLastImage } from "../../utils/lastScanImage";

// Probni skener (task 032): sve se cita u browseru, slika se ne salje na server.
// Vaga + pivo: jedna slika bez okvira; broj i naziv se sami nalaze na slici (utils/sceneText.js).
// Broj sa vage: zeleni displej, 7-segmentne cifre (utils/scaleDisplay.js); bez displeja broj sa papira.
// Broj (rukom): nas citac cifara (utils/digitReader.js, mala CNN trenirana na MNIST-u).
// Naziv piva: tesseract.js + poredjenje sa aktivnim pivima (utils/beerMatch.js).
// Brojac (task 036): OLED displej uredjaja + serijski broj sa nalepnice (utils/counterDisplay.js).
// Kafa (task 039): sivi LCD vage za kafu, grami bez decimala (utils/coffeeScale.js); artikal "Kafa".
// Prosuto (task 040): kanta sa oznakama litara, nivo piva (utils/spillBucket.js); bez piva, litri.
// Tekst: tesseract.js; jezicki podaci se jednom preuzmu sa CDN-a i kesiraju.

const MAX_SIDE = 1600; // veca slika ne pomaze citanju, a usporava ga

// Task 043: konobar posle citanja vidi samo vrednost i formu za slanje. Dijagnostika
// (isecci sa slike, upozorenje "Nesigurno", sigurnost, cifre sa "mozda", L1-L8, izbor oznake kante) ostaje u kodu.
const SHOW_SCAN_DETAILS = false;

const MODES = [
  { id: "both", label: "Vaga + pivo", action: "Pročitaj vagu i pivo" },
  { id: "counter", label: "Brojač + pivo", action: "Pročitaj brojač" },
  { id: "coffee", label: "Kafa", action: "Pročitaj vagu za kafu" },
  { id: "spill", label: "Otpis", action: "Pročitaj kantu" },
  // Probe (task 032), sklonjene sa ekrana konobara (task 043); kod ostaje
  { id: "digits", label: "Broj", action: "Pročitaj broj", hidden: true },
  { id: "beer", label: "Naziv piva", action: "Prepoznaj pivo", hidden: true },
  { id: "text", label: "Tekst", action: "Pročitaj tekst", hidden: true },
];

// Bez tinte u okviru: poruka korisniku umesto praznog rezultata
class NoInkError extends Error {
  constructor(what) {
    super(what);
    this.what = what;
  }
}

// Citac cifara (model ~100 KB) se ucitava tek pri prvom citanju
let digitModelPromise = null;
function getDigitModel() {
  if (!digitModelPromise) {
    digitModelPromise = Promise.all([import("../../utils/digitReader"), import("../../utils/digitModel.json")]).then(
      ([reader, json]) => ({ reader, model: reader.loadDigitModel(json.default) }),
    );
    digitModelPromise.catch(() => {
      digitModelPromise = null;
    });
  }
  return digitModelPromise;
}

// Maska (1 = tinta) -> PNG crno na belom
function maskToBlob(mask, w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  const out = ctx.createImageData(w, h);
  for (let i = 0; i < mask.length; i++) {
    const v = mask[i] ? 0 : 255;
    out.data[i * 4] = out.data[i * 4 + 1] = out.data[i * 4 + 2] = v;
    out.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(out, 0, 0);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

// Fajl -> slika sa sirovim bojama. Slike sa telefona nose profil "Display P3"; Chrome ih inace pri
// crtanju preracuna u sRGB, a to jarko zeleno svetlo vage odsece (crveni kanal podloge -> 0) i
// citac displeja gubi kontrast (u probi: 11.65 -> "711.65", 26.45 -> "25.45"). Bez preracunavanja
// browser daje iste piksele kao testovi. Gde opcija ne postoji, koristi se obicna <img>.
async function decodeImage(file) {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { colorSpaceConversion: "none", imageOrientation: "from-image" });
      diag("image-decode", { raw: true, width: bitmap.width, height: bitmap.height });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch {
      // stariji browser: ispod
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Slika ne može da se otvori."));
      el.src = url;
    });
    diag("image-decode", { raw: false, width: img.naturalWidth, height: img.naturalHeight });
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => {} };
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Fajl -> canvas sa slikom smanjenom na MAX_SIDE
async function loadCanvas(file, maxSide = MAX_SIDE) {
  const img = await decodeImage(file);
  try {
    const { width, height } = fitSize(img.width, img.height, maxSide);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img.source, 0, 0, width, height);
    return { canvas, ctx, width, height };
  } finally {
    img.close();
  }
}

// Slika -> { blob (prikaz/dijagnostika), clean }. withClean: samo tinta, bez linija i ivica,
// isecena oko teksta (extractDigits, maska u `clean`) — za broj i naziv piva;
// inace smanjena, po zelji siva i kontrastna.
async function prepareImage(file, enhance, withClean, what) {
  const { canvas, ctx, width, height } = await loadCanvas(file);
  if (withClean) {
    const data = ctx.getImageData(0, 0, width, height).data;
    // svetle cifre/slova na tamnom (LED displej): boje se obrnu
    const clean = extractDigits(data, width, height, isDarkBackground(data));
    if (!clean) throw new NoInkError(what);
    return { blob: await maskToBlob(clean.mask, clean.width, clean.height), clean };
  }
  if (enhance) {
    const pixels = ctx.getImageData(0, 0, width, height);
    grayscaleStretch(pixels.data);
    ctx.putImageData(pixels, 0, 0);
  }
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  return { blob, clean: null };
}

// Citaci scene se ucitavaju tek kad zatrebaju (zajedno sa citacem cifara)
let sceneModulePromise = null;
function getSceneModule() {
  if (!sceneModulePromise) {
    sceneModulePromise = import("../../utils/sceneText");
    sceneModulePromise.catch(() => {
      sceneModulePromise = null;
    });
  }
  return sceneModulePromise;
}

// Sivi/crno-beli RGBA isecak -> PNG (za Tesseract i prikaz)
function imageToBlob(img) {
  const canvas = document.createElement("canvas");
  canvas.width = img.width;
  canvas.height = img.height;
  canvas.getContext("2d").putImageData(new ImageData(img.data, img.width, img.height), 0, 0);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

// Natpis piva na buretu (stampani papir, privezak Stara cigla) se ucitava kad zatreba
let labelModulePromise = null;
function getLabelModule() {
  if (!labelModulePromise) {
    labelModulePromise = import("../../utils/beerLabel");
    labelModulePromise.catch(() => {
      labelModulePromise = null;
    });
  }
  return labelModulePromise;
}

// Slika koja ide uz ocitavanje (task 037): smanjena na 1000 px, JPEG ~100 KB, za pregled kod admina
const SEND_IMAGE_SIDE = 1000;
async function sceneJpeg(file) {
  const { canvas } = await loadCanvas(file, SEND_IMAGE_SIDE);
  return canvas.toDataURL("image/jpeg", 0.72);
}

// Citac brojaca (OLED displej) se ucitava kad zatreba
let counterModulePromise = null;
function getCounterModule() {
  if (!counterModulePromise) {
    counterModulePromise = import("../../utils/counterDisplay");
    counterModulePromise.catch(() => {
      counterModulePromise = null;
    });
  }
  return counterModulePromise;
}

// Citac displeja vage (bez modela, mali) se takodje ucitava tek kad zatreba
let scaleModulePromise = null;
function getScaleModule() {
  if (!scaleModulePromise) {
    scaleModulePromise = import("../../utils/scaleDisplay");
    scaleModulePromise.catch(() => {
      scaleModulePromise = null;
    });
  }
  return scaleModulePromise;
}

// Citac vage za kafu se ucitava kad zatreba
let coffeeModulePromise = null;
function getCoffeeModule() {
  if (!coffeeModulePromise) {
    coffeeModulePromise = import("../../utils/coffeeScale");
    coffeeModulePromise.catch(() => {
      coffeeModulePromise = null;
    });
  }
  return coffeeModulePromise;
}

// Citac kante (prosuto) se ucitava kad zatreba
let spillModulePromise = null;
function getSpillModule() {
  if (!spillModulePromise) {
    spillModulePromise = import("../../utils/spillBucket");
    spillModulePromise.catch(() => {
      spillModulePromise = null;
    });
  }
  return spillModulePromise;
}

// Kanta: pronadjene oznake (zuto, sa brojem litara) i nivo piva (plavo) preko slike, za proveru
function spillOverlay(canvas, spill) {
  const out = document.createElement("canvas");
  const scale = Math.min(1, 900 / Math.max(canvas.width, canvas.height));
  out.width = Math.round(canvas.width * scale);
  out.height = Math.round(canvas.height * scale);
  const ctx = out.getContext("2d");
  ctx.drawImage(canvas, 0, 0, out.width, out.height);
  ctx.lineWidth = 3;
  ctx.font = `bold ${Math.round(out.height * 0.03)}px sans-serif`;
  spill.marks.forEach((m, i) => {
    const y = m.cy * scale;
    ctx.strokeStyle = "#FACC15";
    ctx.strokeRect(m.x * scale, m.y * scale, m.width * scale, m.height * scale);
    ctx.fillStyle = "#FACC15";
    ctx.fillText(`${spill.lowestLabel - (spill.marks.length - 1 - i)}L`, (m.x + m.width) * scale + 8, y + 8);
  });
  if (spill.surfaceY != null) {
    ctx.strokeStyle = "#38BDF8";
    ctx.beginPath();
    ctx.moveTo(0, spill.surfaceY * scale);
    ctx.lineTo(out.width, spill.surfaceY * scale);
    ctx.stroke();
  }
  return new Promise((resolve) => out.toBlob(resolve, "image/jpeg", 0.8));
}

// Zasto je citanje displeja nesigurno (scaleDisplay problems -> tekst za konobara)
const SCALE_PROBLEMS = {
  tacka: "nije pronađen decimalni zarez",
  "male cifre": "displej je predaleko",
  raspored: "cifre se ne vide jasno",
  kontrast: "slab kontrast ili odsjaj na displeju",
  "preko 5000 g": "broj je veći od 5000 g (vaga ne meri više)",
};

// Vrednost u polju za slanje: grami bez decimala (kafa), ostalo sa dve
function sendText(item) {
  if (item.decimals === 0) return item.prepoznato == null ? "" : String(Math.round(item.prepoznato));
  if (item.decimals === 1) return item.prepoznato == null ? "" : item.prepoznato.toFixed(1).replace(".", ",");
  return formatReadingValue(item.prepoznato);
}

// Rezultat citaca displeja -> oblik koji prikazuje "Broj sa vage" (zarez kao poseban znak)
function scaleNumber(weight) {
  const [intPart, fracPart = ""] = weight.text.split(".");
  const digits = weight.digits.map((d) => ({ digit: d.digit, prob: d.prob, second: d.second }));
  if (fracPart) digits.splice(intPart.length, 0, { digit: ",", prob: 1, sep: true });
  const text = fracPart ? `${intPart},${fracPart}` : intPart;
  return {
    text,
    numbers: text ? [text] : [],
    confidence: Math.round(weight.confidence * 100),
    digits,
    problems: weight.problems.map((p) => SCALE_PROBLEMS[p] || p),
    source: "vaga",
  };
}

function seconds(started) {
  return ((performance.now() - started) / 1000).toFixed(1);
}

function KonobarScan() {
  // Slika iz sessionStorage, ako je browser ponovo ucitao stranicu posle slikanja (jedan okvir)
  const [restored] = useState(() => {
    installScanDiag();
    const last = loadLastImage();
    diag("scan-mount", { restoredImage: !!last, bytes: last ? last.size : 0 });
    return last;
  });
  // "both" = vaga + papiric na jednoj slici (bez okvira); ostalo su probe sa jednim okvirom
  // Vracanje slike postoji samo za probne rezime sa okvirom (sklonjeni, task 043), pa se ne koristi
  const showTrials = MODES.some((m) => m.id === "digits" && !m.hidden);
  const [mode, setMode] = useState(restored && showTrials ? "digits" : "both");
  // Slike: { scene } (cela slika) ili { main } (isecak iz okvira)
  const [shots, setShots] = useState(() => (restored && showTrials ? { main: restored } : {}));
  const [previews, setPreviews] = useState(() => (restored && showTrials ? { main: URL.createObjectURL(restored) } : {}));
  const [processed, setProcessed] = useState({});
  const [enhance, setEnhance] = useState(true);
  const [chosenBeer, setChosenBeer] = useState(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);
  // Vrednosti za slanje (task 037): konobar moze da izmeni prepoznato. { [key]: tekst }
  const [edits, setEdits] = useState({});
  const [send, setSend] = useState({ state: "idle", message: "" }); // idle | sending | sent | error
  // Dan (nalog) za koji se salje: danas, a posle ponoci (pre 6h) juce; konobar moze da promeni
  const [forDate, setForDate] = useState(() => defaultReadingDate());
  const [error, setError] = useState("");
  const [cameraOpen, setCameraOpen] = useState(false);

  const workerRef = useRef(null);
  const beersRef = useRef(null);
  const cameraInput = useRef(null);
  const galleryInput = useRef(null);

  // cela slika bez okvira: vaga + pivo i brojac
  const isSceneMode = (id) => id === "both" || id === "counter" || id === "coffee" || id === "spill";
  const sceneMode = isSceneMode(mode);
  const shotKey = sceneMode ? "scene" : "main";
  const ready = !!shots[shotKey];

  // Ugasi OCR worker kad se napusti stranica
  useEffect(() => {
    return () => {
      if (workerRef.current) workerRef.current.then((w) => w.terminate()).catch(() => {});
    };
  }, []);

  useEffect(() => {
    return () => Object.values(previews).forEach((u) => URL.revokeObjectURL(u));
  }, [previews]);

  useEffect(() => {
    return () => Object.values(processed).forEach((u) => URL.revokeObjectURL(u));
  }, [processed]);

  // Worker (za tekst i naziv piva) se pravi tek pri prvom citanju (biblioteka i jezici su veliki).
  // srp_latn + eng (č, ć, š...).
  function getWorker() {
    if (!workerRef.current) {
      workerRef.current = import("tesseract.js").then(({ createWorker }) =>
        createWorker(["srp_latn", "eng"], 1, {
          logger: (m) => {
            if (m.status === "recognizing text") {
              setProgress(Math.round((m.progress || 0) * 100));
            } else if (m.status && m.status.includes("load")) {
              setStatus("Pripremam čitač (prvi put traje duže)…");
            }
          },
        }),
      );
      workerRef.current.catch(() => {
        workerRef.current = null; // sledeci pokusaj pravi novi
      });
    }
    return workerRef.current;
  }

  // Aktivna piva se ucitavaju jednom po otvaranju skenera
  function loadBeers() {
    if (!beersRef.current) {
      beersRef.current = getKonobarBeers();
      beersRef.current.catch(() => {
        beersRef.current = null;
      });
    }
    return beersRef.current;
  }

  function clearResult() {
    setProcessed({});
    setResult(null);
    setEdits({});
    setSend({ state: "idle", message: "" });
    setChosenBeer(null);
    setError("");
  }

  function pickFile(e) {
    const picked = e.target.files && e.target.files[0];
    e.target.value = ""; // ista slika moze ponovo da se izabere
    if (picked) applyShots({ [shotKey]: picked });
  }

  // "Uslikaj": kamera u stranici kad je HTTPS, inace aplikacija kamere (na nekim telefonima gubi stranicu)
  function openCamera() {
    if (canUseLiveCamera()) setCameraOpen(true);
    else cameraInput.current.click();
  }

  function applyShots(byId) {
    diag("image-applied", Object.fromEntries(Object.entries(byId).map(([k, f]) => [k, f.size])));
    if (byId.scene) diagImage("cela-scena.jpg", byId.scene); // PRIVREMENO (032): cela slika za analizu
    if (byId.main) saveLastImage(byId.main).then((saved) => diag("image-saved", { saved }));
    setCameraOpen(false);
    setShots(byId);
    setPreviews(Object.fromEntries(Object.entries(byId).map(([k, f]) => [k, URL.createObjectURL(f)])));
    clearResult();
  }

  function changeMode(id) {
    setMode(id);
    clearResult();
    // cela slika i isecak iz okvira nisu zamenljivi
    if (isSceneMode(id) !== sceneMode) {
      setShots({});
      setPreviews({});
    }
  }

  // Broj: nas citac cifara
  async function readNumber(file, started) {
    const { blob, clean } = await prepareImage(file, false, true, "broj");
    diagImage("ocr-ulaz-broj.png", blob);
    setStatus("Čitam broj…");
    const { reader, model } = await getDigitModel();
    const read = reader.readDigits(model, clean.mask, clean.width, clean.height);
    diag("digits-done", { text: read.text, digits: read.digits, ms: Math.round(performance.now() - started) });
    return {
      preview: blob,
      number: {
        text: read.text,
        numbers: read.text ? [read.text] : [],
        confidence: Math.round(read.confidence * 100),
        digits: read.digits,
      },
    };
  }

  // Tesseract nad ociscenim natpisom. Dve obrade (obicna i podebljana); u probi je cas jedna,
  // cas druga bila bolja.
  async function readNameTexts(clean) {
    const worker = await getWorker();
    await worker.setParameters({ tessedit_char_whitelist: "", tessedit_pageseg_mode: "6" }); // 6 = blok teksta
    const texts = [];
    for (const mask of [clean.mask, thicken(clean.mask, clean.width, clean.height, 1)]) {
      const { data } = await worker.recognize(await maskToBlob(mask, clean.width, clean.height));
      texts.push(cleanOcrText(data.text));
    }
    return texts;
  }

  // Naziv piva: rukopis slova se cita lose ("Pavlaner P&emice"), ali je spisak piva poznat:
  // bira se najslicniji naziv, a kad nije jasno, konobar bira medju ponudjenima.
  async function readBeer(file, started) {
    const { blob, clean } = await prepareImage(file, false, true, "naziv");
    diagImage("ocr-ulaz-naziv.png", blob);
    setStatus("Čitam naziv piva…");
    const beers = await loadBeers();
    const texts = await readNameTexts(clean);
    const match = matchBeer(texts, beers);
    diag("beer-done", {
      texts,
      best: match.best && match.best.nazivPiva,
      candidates: match.candidates.map((c) => [c.beer.nazivPiva, Math.round(c.score * 100)]),
      ms: Math.round(performance.now() - started),
    });
    return { preview: blob, beer: { text: texts.filter(Boolean).join("  /  "), match, beers } };
  }

  // Slika vage: naziv piva sa stampanog papira na buretu (bilo koji ugao) i boja priveska Stara cigla.
  // Svaki pronadjeni red teksta se ispravi i cita u dva polozaja (papir moze da bude naopako).
  async function readLabelBeer(pixels, width, height, beers, displays) {
    const label = await getLabelModule();
    const panel = label.scalePanel(displays, width, height);
    const exclude = panel ? [panel] : [];
    const lines = label.findTextLines(pixels, width, height, { exclude });
    const tag = label.findStaraCiglaTag(pixels, width, height, { exclude });
    setStatus("Čitam naziv piva…");
    const worker = lines.length ? await getWorker() : null;
    if (worker) await worker.setParameters({ tessedit_char_whitelist: "", tessedit_pageseg_mode: "6" });
    const texts = [];
    let bestLine = null;
    for (const line of lines) {
      const box = { ...line, length: line.length + line.letterSize, thickness: line.thickness + line.letterSize * 0.8 };
      const lineTexts = [];
      let lineImage = null;
      for (const flip of [false, true]) {
        const bw = label.binarize(label.straightenLabel(pixels, width, height, box, { outH: 120, flip }));
        const { data } = await worker.recognize(await imageToBlob(bw));
        const text = cleanOcrText(data.text).replace(/\s+/g, " ").trim();
        if (text) lineTexts.push(text);
        if (!lineImage) lineImage = bw;
      }
      texts.push(...lineTexts);
      const lineScore = lineTexts.length ? matchPrintedLabel(lineTexts, beers).candidates[0]?.score || 0 : 0;
      if (!bestLine || lineScore > bestLine.score) bestLine = { score: lineScore, image: lineImage };
    }
    const match = label.combineBeerEvidence(matchPrintedLabel(texts, beers), tag, beers);
    diag("label-done", {
      lines: lines.map((l) => [Math.round(l.cx), Math.round(l.cy), l.letters, l.letterSize, Math.round((l.angle * 180) / Math.PI)]),
      tag: tag && { kind: tag.kind, share: Math.round(tag.share * 1000) / 10, fill: Math.round(tag.fill * 100) / 100 },
      texts,
      best: match.best && match.best.nazivPiva,
      candidates: match.candidates.map((c) => [c.beer.nazivPiva, Math.round(c.score * 100)]),
    });
    const preview = bestLine && bestLine.score > 0 ? await imageToBlob(bestLine.image) : null;
    return { texts, match, preview };
  }

  // Cela slika: aplikacija sama nalazi natpise i bira koji je broj sa vage, a koji naziv piva
  async function readScene(file, started) {
    setStatus("Tražim broj i naziv na slici…");
    const [{ ctx, width, height }, scaleReader, beers] = await Promise.all([
      loadCanvas(file),
      getScaleModule(),
      loadBeers(),
    ]);
    const pixels = ctx.getImageData(0, 0, width, height).data;
    // Displej vage (zeleno svetlo) ima prednost: tada se broj ne trazi medju natpisima
    const weight = scaleReader.readScale(pixels, width, height);
    diag("scale-done", weight && {
      display: weight.display,
      text: weight.text,
      confidence: Math.round(weight.confidence * 100),
      problems: weight.problems,
      digits: weight.digits.map((d) => [d.digit, Math.round(d.prob * 100), d.second]),
      shear: weight.shear,
      rotated: weight.rotated,
    });
    if (weight) {
      // Vaga je na slici: broj sa displeja, naziv sa stampanog papira / priveska na buretu
      const out = { previews: {} };
      out.send = [{ key: "vaga", label: "Vaga (kg)", vrsta: "vaga", prepoznato: weight.value ?? null, sigurnost: Math.round(weight.confidence * 100) }];
      if (weight.text) {
        out.number = scaleNumber(weight);
        out.previews.number = await maskToBlob(weight.clean.mask, weight.clean.width, weight.clean.height);
        diagImage("ocr-ulaz-broj.png", out.previews.number);
      }
      const displays = scaleReader.findDisplays(pixels, width, height, { upright: false });
      const beer = await readLabelBeer(pixels, width, height, beers, displays);
      out.beer = { text: beer.texts.join("  /  "), match: beer.match, beers };
      if (beer.preview) {
        out.previews.name = beer.preview;
        diagImage("ocr-ulaz-naziv.png", beer.preview);
      }
      diag("scene-done", { mode: "vaga", ms: Math.round(performance.now() - started) });
      return out;
    }

    // Bez vage (proba sa papirom): broj i naziv se traze medju natpisima
    const [scene, { reader, model }] = await Promise.all([getSceneModule(), getDigitModel()]);
    const candidates = scene.sceneCandidates(pixels, width, height);
    diag("scene-blocks", {
      size: [width, height],
      blocks: candidates.map((c) => [c.block.x, c.block.y, c.block.width, c.block.height, c.inverted ? "inv" : ""]),
    });
    if (!candidates.length) throw new NoInkError("scena");
    setStatus("Čitam broj i naziv…");
    const found = await scene.analyzeScene(candidates, {
      readNumber: (c) => reader.readDigits(model, c.mask, c.width, c.height),
      readName: readNameTexts,
      matchName: (texts) => matchBeer(texts, beers),
    });
    const { number, name } = found;
    diag("scene-done", {
      number: number && { text: number.read.text, score: Math.round(number.numberScore * 100), block: number.block },
      name: name && {
        texts: name.texts,
        best: name.match.best && name.match.best.nazivPiva,
        candidates: name.match.candidates.map((c) => [c.beer.nazivPiva, Math.round(c.score * 100)]),
        block: name.block,
      },
      ms: Math.round(performance.now() - started),
    });
    const out = { previews: {} };
    if (number) {
      const read = number.read;
      out.number = {
        text: read.text,
        numbers: read.text ? [read.text] : [],
        confidence: Math.round(read.confidence * 100),
        digits: read.digits,
      };
      out.previews.number = await maskToBlob(number.clean.mask, number.clean.width, number.clean.height);
      diagImage("ocr-ulaz-broj.png", out.previews.number);
    }
    if (name) {
      out.beer = { text: name.texts.filter(Boolean).join("  /  "), match: name.match, beers };
      out.previews.name = await maskToBlob(name.clean.mask, name.clean.width, name.clean.height);
      diagImage("ocr-ulaz-naziv.png", out.previews.name);
    } else {
      // papiric nije nadjen: konobar bira pivo sa spiska
      out.beer = { text: "", match: { best: null, candidates: [] }, beers };
    }
    return out;
  }

  // Brojac: OLED displej (vrednosti L1-L8 po polozaju) i serijski broj uredjaja sa nalepnice.
  // OLED se cita na vise pragova (displeji se razlikuju) i uzima citanje sa najvise linija.
  // Cifre jos nisu pouzdane (oreol: 5 -> 6, sitni znakovi), pa je vrednost uvek za proveru (task 036).
  async function readCounter(file, started) {
    setStatus("Tražim displej brojača…");
    const [{ ctx, width, height }, counter, beers] = await Promise.all([loadCanvas(file), getCounterModule(), loadBeers()]);
    const pixels = ctx.getImageData(0, 0, width, height).data;
    const oled = counter.findOled(pixels, width, height);
    diag("counter-oled", oled);
    if (!oled) throw new NoInkError("brojac");
    setStatus("Čitam brojač…");
    const worker = await getWorker();
    await worker.setParameters({ tessedit_pageseg_mode: "6", tessedit_char_whitelist: "L0123456789:.,BRP " });
    let best = null;
    const tries = [];
    for (const threshold of counter.oledThresholds(pixels, width, height, oled)) {
      const img = counter.oledImage(pixels, width, height, oled, { threshold });
      const blob = await imageToBlob(img);
      const { data } = await worker.recognize(blob);
      const read = { threshold, text: data.text, confidence: data.confidence, lines: counter.parseCounterText(data.text).lines, blob };
      tries.push([threshold, Object.keys(read.lines).length, Math.round(data.confidence || 0)]);
      best = counter.betterCounterRead(best, read);
    }
    const labelBlob = await imageToBlob(counter.labelImage(pixels, width, height, oled));
    await worker.setParameters({ tessedit_pageseg_mode: "6", tessedit_char_whitelist: "" });
    const labelText = (await worker.recognize(labelBlob)).data.text;
    const { lines } = best;
    const serial = counter.parseSerial(labelText);
    const device = counter.counterReading(serial, lines, beers);
    diag("counter-done", {
      tries,
      threshold: best.threshold,
      oledText: best.text,
      labelText,
      lines,
      serial,
      readings: device && device.readings.map((r) => [r.line, r.beerName, r.tap, r.value]),
      ms: Math.round(performance.now() - started),
    });
    diagImage("ocr-ulaz-broj.png", best.blob);
    diagImage("ocr-ulaz-naziv.png", labelBlob);

    // nepoznat uredjaj: prikazuje se L1, konobar bira pivo
    const readings = device ? device.readings : [{ line: "L1", beer: null, tap: 1, value: lines.L1 ?? null }];
    const fmt = (v) => (v == null ? "" : v.toFixed(2).replace(".", ","));
    const first = readings[0];
    const problems = [];
    if (readings.some((r) => r.value == null)) problems.push(`nije pročitano: ${readings.filter((r) => r.value == null).map((r) => r.line).join(", ")}`);
    if (readings.some((r) => r.value != null)) problems.push("cifre sa ovog displeja još nisu pouzdane — proverite vrednost");
    if (!serial) problems.push("serijski broj sa nalepnice nije pročitan");
    else if (!device) problems.push(`nepoznat uređaj ${serial}`);
    const beer = readings.find((r) => r.beer)?.beer || null;
    return {
      send: readings.map((r) => ({
        key: r.line,
        label: readings.length > 1 ? `Točilica ${r.tap} (${r.line})` : `Brojač ${r.line}`,
        vrsta: "brojac",
        tocilica: r.tap,
        linija: r.line,
        uredjaj: serial,
        prepoznato: r.value,
        sigurnost: r.value == null ? 0 : 60,
      })),
      previews: { number: best.blob, name: labelBlob },
      number: {
        title: `Brojač ${readings.map((r) => r.line).join(" + ")}`,
        text: fmt(first.value),
        numbers: readings.map((r) => fmt(r.value)).filter(Boolean),
        confidence: first.value == null ? 0 : 60, // do potvrde uvek za proveru (task 036)
        digits: [],
        problems,
        lines,
        mapped: readings.map((r) => r.line),
        taps: readings.length > 1 ? readings.map((r) => ({ line: r.line, tap: r.tap, text: fmt(r.value) })) : null,
      },
      beer: {
        text: serial ? `SN: ${serial}` : "",
        match: { best: beer, candidates: beer ? [{ beer, score: 1 }] : [] },
        beers,
      },
    };
  }

  // Kafa: displej vage za kafu (grami); artikal "Kafa" se bira sam, konobar moze da promeni
  async function readCoffee(file, started) {
    setStatus("Tražim displej vage za kafu…");
    const [{ ctx, width, height }, coffee, beers] = await Promise.all([loadCanvas(file), getCoffeeModule(), loadBeers()]);
    const pixels = ctx.getImageData(0, 0, width, height).data;
    const weight = coffee.readCoffeeScale(pixels, width, height);
    diag("coffee-done", weight && {
      text: weight.text,
      confidence: Math.round(weight.confidence * 100),
      problems: weight.problems,
      digits: weight.digits.map((d) => [d.digit, Math.round(d.prob * 100), d.second]),
      rotated: weight.rotated,
      kind: weight.kind,
      region: weight.region,
      views: weight.views,
      ms: Math.round(performance.now() - started),
    });
    if (!weight || !weight.text) throw new NoInkError("kafa");
    const preview = await maskToBlob(weight.clean.mask, weight.clean.width, weight.clean.height);
    diagImage("ocr-ulaz-broj.png", preview);
    const kafa = beers.find((b) => b.nazivPiva.trim().toLowerCase() === "kafa") || null;
    return {
      send: [{ key: "kafa", label: "Kafa (g)", vrsta: "vaga", prepoznato: weight.value, sigurnost: Math.round(weight.confidence * 100), decimals: 0 }],
      previews: { number: preview },
      number: { ...scaleNumber(weight), title: "Vaga za kafu (g)" },
      beer: {
        title: "Artikal",
        text: kafa ? "Kafa" : "artikal „Kafa“ nije aktivan — izaberite ručno",
        match: { best: kafa, candidates: kafa ? [{ beer: kafa, score: 1 }] : [] },
        beers,
      },
    };
  }

  // Prosuto: oznake litara na kanti i nivo piva. Broj na oznaci se ne cita: najniza oznaka se
  // pretpostavi (gornja vidljiva = 7L), a konobar je potvrdi ili promeni (spillLabel).
  async function readSpill(file, started) {
    setStatus("Tražim oznake na kanti i nivo piva…");
    const [{ canvas, ctx, width, height }, spill] = await Promise.all([loadCanvas(file), getSpillModule()]);
    const pixels = ctx.getImageData(0, 0, width, height).data;
    const read = spill.readSpill(pixels, width, height);
    diag("spill-done", read && {
      marks: read.marks.map((m) => [m.x, m.y, m.width, m.height, Math.round(m.cy)]),
      surfaceY: read.surfaceY,
      lowestLabel: read.lowestLabel,
      value: read.value,
      problems: read.problems,
      size: [width, height],
      ms: Math.round(performance.now() - started),
    });
    if (!read) throw new NoInkError("kanta");
    const preview = await spillOverlay(canvas, read);
    diagImage("ocr-ulaz-broj.jpg", preview);
    return {
      send: [{ key: "prosuto", label: "Otpis (litri)", vrsta: "prosuto", prepoznato: read.value, sigurnost: Math.round(read.confidence * 100), decimals: 1 }],
      previews: { number: preview },
      number: {
        title: "Otpis (kanta), litri",
        text: read.value == null ? "" : read.value.toFixed(1).replace(".", ","),
        numbers: [],
        confidence: Math.round(read.confidence * 100),
        digits: [],
        problems: read.problems.length ? read.problems : ["predlog"],
        hint:
          read.marks.length === 1 && read.surfaceY != null
            ? "Iznad piva je samo jedna oznaka (7L), pa je vrednost gruba procena (oko ±0,3 L). Proverite nivo na slici i ispravite ako treba."
            : read.problems.length
              ? `Nesigurno (${read.problems.join(", ")}). Slikajte ponovo uspravno, tako da se vide oznake i nivo piva.`
              : "Predlog: na slici proverite da su oznake (žuto) i nivo piva (plavo) na pravom mestu i da je najniža oznaka tačna.",
      },
      spill: read.surfaceY == null ? null : { marks: read.marks, surfaceY: read.surfaceY, lowestLabel: read.lowestLabel },
    };
  }

  // Konobar menja najnizu oznaku iznad piva (npr. 3L): vrednost se racuna ponovo
  async function changeSpillLabel(label) {
    if (!result || !result.spill) return;
    const { spillLiters } = await getSpillModule();
    const value = spillLiters(label, result.spill.marks, result.spill.surfaceY);
    diag("spill-label", { label, value });
    const item = { ...result.send[0], prepoznato: value };
    setResult({
      ...result,
      spill: { ...result.spill, lowestLabel: label },
      send: [item],
      number: { ...result.number, text: value.toFixed(1).replace(".", ",") },
    });
    setEdits({ prosuto: sendText(item) });
  }

  async function readFreeText(file, started) {
    const { blob } = await prepareImage(file, enhance, false, "tekst");
    diagImage("ocr-ulaz.png", blob);
    setStatus("Čitam tekst…");
    const worker = await getWorker();
    await worker.setParameters({ tessedit_char_whitelist: "", tessedit_pageseg_mode: "3" }); // 3 = stranica teksta
    const { data } = await worker.recognize(blob);
    const text = cleanOcrText(data.text);
    diag("ocr-done", { confidence: data.confidence, text, ms: Math.round(performance.now() - started) });
    return { preview: blob, text: { text, numbers: extractNumbers(text), confidence: Math.round(data.confidence || 0) } };
  }

  async function read() {
    if (!ready || busy) return;
    setBusy(true);
    clearResult();
    setProgress(0);
    setStatus("Pripremam sliku…");
    const started = performance.now();
    diag("ocr-start", { mode, enhance });
    try {
      const out = {};
      const shown = {};
      if (sceneMode) {
        const sceneReader = { counter: readCounter, coffee: readCoffee, spill: readSpill }[mode] || readScene;
        const r = await sceneReader(shots.scene, started);
        if (r.number) out.number = r.number;
        if (r.spill) out.spill = r.spill;
        out.beer = r.beer;
        if (r.send) {
          out.send = r.send;
          setEdits(Object.fromEntries(r.send.map((x) => [x.key, sendText(x)])));
        }
        for (const [k, blob] of Object.entries(r.previews)) shown[k] = URL.createObjectURL(blob);
      } else {
        const reader = { digits: readNumber, beer: readBeer, text: readFreeText }[mode];
        const r = await reader(shots.main, started);
        Object.assign(out, r);
        delete out.preview;
        shown.main = URL.createObjectURL(r.preview);
      }
      setProcessed(shown);
      if (out.beer) setChosenBeer(out.beer.match.best);
      setResult({ ...out, seconds: seconds(started) });
    } catch (err) {
      console.error(err);
      const what = err instanceof NoInkError ? err.what : null;
      diag("ocr-error", { message: String(err && err.message ? err.message : err), noInk: what });
      if (what === "scena") setError("Na slici nije pronađen ni broj ni natpis. Slikajte ponovo, bliže.");
      else if (what === "kanta")
        setError("Na slici nisu pronađene oznake litara na kanti. Slikajte uspravno, tako da se vide oznake i nivo piva.");
      else if (what === "kafa")
        setError("Na slici nije pronađen broj sa vage za kafu. Slikajte displej izbliza, bez odsjaja.");
      else if (what === "brojac")
        setError("Na slici nije pronađen displej brojača. Slikajte bliže, tako da se vide nalepnica (SN) i displej.");
      else if (what === "naziv")
        setError("U okviru nije pronađen naziv. Slikajte ponovo tako da papirić bude u okviru.");
      else if (what === "broj")
        setError("U žutom okviru nije pronađen broj. Slikajte ponovo tako da broj bude u okviru.");
      else if (what) setError("U okviru nije pronađen tekst. Slikajte ponovo.");
      else setError("Čitanje nije uspelo. Proverite internet (prvi put se preuzima čitač) i pokušajte ponovo.");
    } finally {
      setBusy(false);
      setStatus("");
    }
  }

  // Slanje ocitavanja (task 037): pivo + vrednost (mozda izmenjena) + smanjena slika
  async function sendReadings() {
    if (!result || !result.send || send.state === "sending") return;
    const values = result.send.map((x) => ({ ...x, vrednost: parseReadingValue(edits[x.key]) }));
    const needsBeer = values.some((v) => v.vrsta !== "prosuto"); // prosuto je bez piva
    if (needsBeer && !chosenBeer) return setSend({ state: "error", message: "Izaberite pivo." });
    const range = readingDateRange();
    if (!forDate || forDate < range.min || forDate > range.max)
      return setSend({ state: "error", message: "Izaberite dan za koji šaljete (do 14 dana unazad)." });
    if (values.some((v) => v.vrednost == null)) return setSend({ state: "error", message: "Unesite ispravnu vrednost (npr. 25,40)." });
    setSend({ state: "sending", message: "" });
    const errorText = (err) => (err && err.response && err.response.data && err.response.data.message) || null;
    try {
      const slika = await sceneJpeg(shots.scene);
      // svaka vrednost posebno: ako je za jednu tocilicu vec poslato (409), ostale ipak idu
      let ok = 0;
      const already = [];
      for (const v of values) {
        try {
          await postKonobarReading({
            datum: forDate,
            vrsta: v.vrsta,
            idPiva: v.vrsta === "prosuto" ? null : chosenBeer.id,
            tocilica: v.tocilica ?? null,
            linija: v.linija ?? null,
            uredjaj: v.uredjaj ?? null,
            prepoznato: v.prepoznato,
            vrednost: v.vrednost,
            sigurnost: v.sigurnost,
            slika,
          });
          ok++;
        } catch (err) {
          if (!(err && err.response && err.response.status === 409)) throw err;
          already.push(errorText(err) || "Već poslato za taj dan.");
        }
      }
      diag("reading-sent", { datum: forDate, ok, already: already.length, values: values.map((v) => [v.key, v.prepoznato, v.vrednost, isEdited(v.prepoznato, v.vrednost)]) });
      if (already.length === 0) setSend({ state: "sent", message: ok > 1 ? `Poslato (${ok})` : "Poslato" });
      else setSend({ state: "error", message: (ok > 0 ? `Poslato ${ok}. ` : "") + already.join(" ") });
    } catch (err) {
      setSend({ state: "error", message: errorText(err) || "Slanje nije uspelo. Proverite internet i pokušajte ponovo." });
    }
  }

  function copyText() {
    const t = result && result.text && result.text.text;
    if (t && navigator.clipboard) navigator.clipboard.writeText(t).catch(() => {});
  }

  const currentMode = MODES.find((m) => m.id === mode);

  return (
    <div className="flex min-h-[calc(100dvh-4rem)] justify-center pt-14 pb-4 text-left sm:px-4">
      {cameraOpen ? (
        <CameraCapture
          guides={sceneMode ? [] : SINGLE_GUIDE}
          hint={
            mode === "counter"
              ? "Uslikajte nalepnicu (SN) i displej brojača, izbliza"
              : mode === "coffee"
                ? "Uslikajte displej vage za kafu, izbliza"
                : mode === "spill"
                  ? "Uslikajte kantu uspravno: oznake litara i nivo piva"
                  : sceneMode
                ? "Uslikajte vagu i papirić sa nazivom piva"
                : "Broj neka popuni žuti okvir"
          }
          onCapture={applyShots}
          onClose={() => setCameraOpen(false)}
        />
      ) : null}
      <div className="w-full max-w-md space-y-4">
        <div className="flex items-center gap-3">
          <Link
            to="/konobar"
            aria-label="Nazad"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/70 transition hover:bg-white/10 hover:text-white"
          >
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-white">Skener</h1>
            {/* Dva reda rezervisana (task 043), da promena izbora ne pomera karticu ispod. */}
            <p className="min-h-8 text-xs text-white/50">
              {restored && shots.main === restored
                ? "Vraćena je poslednja slika (stranica je ponovo učitana)"
                : mode === "counter"
                  ? "Jedna slika: nalepnica sa serijskim brojem i displej brojača"
                  : mode === "coffee"
                    ? "Jedna slika: displej vage za kafu (grami)"
                    : mode === "spill"
                      ? "Jedna slika, uspravno: oznake litara na kanti i nivo piva"
                      : sceneMode
                    ? "Jedna slika: vaga i papirić sa nazivom piva, bilo gde u kadru"
                    : "Probna verzija: slikajte tekst na papiru"}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#2A2F36] p-4 shadow-xl shadow-black/20">
          <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={pickFile} />
          <input ref={galleryInput} type="file" accept="image/*" className="hidden" onChange={pickFile} />

          <div className="mb-3">
            <div className="mb-1.5 text-xs text-white/50">Šta je na slici?</div>
            <div role="radiogroup" aria-label="Šta je na slici" className="grid grid-cols-2 gap-1 rounded-xl bg-black/30 p-1 sm:grid-cols-4">
              {MODES.filter((m) => !m.hidden).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={mode === m.id}
                  disabled={busy}
                  onClick={() => changeMode(m.id)}
                  className={
                    "rounded-lg px-1 py-2 text-xs font-medium transition sm:text-sm " +
                    (mode === m.id ? "bg-[#FACC15] text-black" : "text-white/70 hover:bg-white/10")
                  }
                >
                  {m.label}
                </button>
              ))}
            </div>
            {mode === "text" ? (
              <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-white/80">
                <input type="checkbox" className="h-4 w-4 accent-[#FACC15]" checked={enhance} onChange={(e) => setEnhance(e.target.checked)} />
                Pojačaj kontrast (sivo)
              </label>
            ) : null}
          </div>

          {ready ? (
            <div className="mb-3 space-y-2">
              <img
                src={processed[shotKey] || previews[shotKey]}
                alt="Izabrana slika"
                className="max-h-72 w-full rounded-xl bg-black/30 object-contain"
              />
              {/* Vaga + pivo: sta je aplikacija nasla na slici */}
              {SHOW_SCAN_DETAILS && [
                ["name", mode === "counter" ? "Nalepnica (SN)" : "Pronađen naziv"],
                ["number", mode === "counter" ? "Displej brojača" : mode === "spill" ? "Oznake (žuto) i nivo piva (plavo)" : "Pronađen broj"],
              ].map(([k, label]) =>
                processed[k] ? (
                  <div key={k}>
                    <div className="mb-1 text-xs text-white/50">{label}</div>
                    <img src={processed[k]} alt={label} className="max-h-20 w-full rounded-lg bg-white object-contain" />
                  </div>
                ) : null,
              )}
            </div>
          ) : (
            <div className="mb-3 flex h-40 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 text-center text-sm text-white/50">
              <ScanLine size={28} />
              {mode === "counter"
                ? "Uslikajte nalepnicu i displej brojača"
                : mode === "coffee"
                  ? "Uslikajte displej vage za kafu"
                  : mode === "spill"
                    ? "Uslikajte kantu za otpis"
                    : sceneMode
                  ? "Uslikajte vagu i papirić sa nazivom piva"
                  : "Još nema slike"}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button type="button" className={btn("primary", "lg")} onClick={openCamera} disabled={busy}>
              <Camera size={18} />
              Uslikaj
            </button>
            <button type="button" className={btn("secondary", "lg")} onClick={() => galleryInput.current.click()} disabled={busy}>
              <ImageUp size={18} />
              Iz galerije
            </button>
          </div>

          <button type="button" className={btn("primary", "lg") + " mt-4 w-full"} onClick={read} disabled={!ready || busy}>
            {busy ? <Loader2 size={18} className="animate-spin" /> : <ScanLine size={18} />}
            {busy ? "Čitam…" : currentMode.action}
          </button>

          {busy ? (
            <div className="mt-3">
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-[#FACC15] transition-all" style={{ width: progress + "%" }} />
              </div>
              <p className="mt-1.5 text-xs text-white/50">{status}</p>
            </div>
          ) : null}
        </div>

        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-sm text-red-300"
          >
            <CircleAlert size={18} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        {result ? (
          <div className="space-y-4 rounded-2xl border border-white/10 bg-[#2A2F36] p-4 shadow-xl shadow-black/20">
            {result.beer ? (
              <section>
                <h2 className="text-base font-semibold text-white">{result.beer.title || "Pivo"}</h2>
                <BeerChoice
                  match={result.beer.match}
                  beers={result.beer.beers}
                  chosen={chosenBeer}
                  onChoose={(beer) => {
                    diag("beer-chosen", { beer: beer && beer.nazivPiva, auto: result.beer.match.best && result.beer.match.best.id });
                    setChosenBeer(beer);
                  }}
                />
                {SHOW_SCAN_DETAILS ? <p className="mt-2 truncate text-xs text-white/40">Pročitano: {result.beer.text || "—"}</p> : null}
              </section>
            ) : null}

            {result.number ? (
              <section>
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-base font-semibold text-white">{result.number.title || "Broj sa vage"}</h2>
                  {SHOW_SCAN_DETAILS ? <span className="text-xs text-white/50">sigurnost {result.number.confidence}%</span> : null}
                </div>
                {result.number.taps ? (
                  <div className="mt-2 space-y-1.5">
                    {result.number.taps.map((t) => (
                      <div key={t.line} className="flex items-baseline justify-between rounded-xl bg-black/30 px-3 py-2">
                        <span className="text-sm text-white/60">
                          Točilica {t.tap} ({t.line})
                        </span>
                        <span className="font-mono text-2xl font-semibold text-white">{t.text || "—"}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mt-2 rounded-xl bg-black/30 p-3 text-center font-mono text-3xl font-semibold text-white">
                    {result.number.text || "—"}
                  </div>
                )}
                {SHOW_SCAN_DETAILS && result.number.problems && result.number.problems.length ? (
                  <p className="mt-2 rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
                    {result.number.hint || (
                      <>
                        Nesigurno ({result.number.problems.join(", ")}). Slikajte ponovo: bliže, pravo i bez odsjaja na
                        displeju.
                      </>
                    )}
                  </p>
                ) : null}
                {SHOW_SCAN_DETAILS && result.spill ? (
                  <div className="mt-3">
                    <div className="mb-1.5 text-xs text-white/60">Najniža oznaka iznad piva</div>
                    <div className="grid grid-cols-7 gap-1">
                      {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => changeSpillLabel(n)}
                          disabled={send.state === "sending" || send.state === "sent"}
                          className={
                            "rounded-lg py-1.5 text-sm font-medium transition " +
                            (result.spill.lowestLabel === n ? "bg-[#FACC15] text-black" : "bg-white/5 text-white/70 hover:bg-white/10")
                          }
                        >
                          {n}L
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
                {SHOW_SCAN_DETAILS && result.number.lines && Object.keys(result.number.lines).length ? (
                  <div className="mt-3 grid grid-cols-4 gap-1.5 text-center font-mono text-xs">
                    {["L1", "L2", "L3", "L4", "L5", "L6", "L7", "L8"].map((name) => (
                      <div
                        key={name}
                        className={
                          "rounded-lg px-1.5 py-1 " +
                          ((result.number.mapped || []).includes(name) ? "bg-[#FACC15]/20 text-white" : "bg-white/5 text-white/60")
                        }
                      >
                        <div className="text-[10px] text-white/40">{name}</div>
                        {result.number.lines[name] == null ? "—" : result.number.lines[name].toFixed(2).replace(".", ",")}
                      </div>
                    ))}
                  </div>
                ) : null}
                {SHOW_SCAN_DETAILS && result.number.digits.length ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {result.number.digits.map((d, i) => (
                      <div
                        key={i}
                        className={
                          "rounded-lg px-2.5 py-1.5 text-center " +
                          (d.prob < 0.8 ? "border border-amber-400/50 bg-amber-400/10" : "bg-white/5")
                        }
                      >
                        <div className="font-mono text-lg font-semibold text-white">{d.digit}</div>
                        <div className="text-[11px] text-white/50">{d.sep ? "zarez" : Math.round(d.prob * 100) + "%"}</div>
                        {d.prob < 0.8 ? <div className="text-[11px] text-amber-300">možda {d.second}</div> : null}
                      </div>
                    ))}
                  </div>
                ) : null}
              </section>
            ) : null}

            {result.text ? (
              <section>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-white">Pročitano</h2>
                  <button type="button" className={btn("secondary", "sm")} onClick={copyText} disabled={!result.text.text}>
                    <Copy size={14} />
                    Kopiraj
                  </button>
                </div>
                <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-black/30 p-3 font-mono text-sm text-white">
                  {result.text.text || "(ništa nije prepoznato)"}
                </pre>
                <p className="mt-2 text-xs text-white/50">
                  Sigurnost {result.text.confidence}% · brojevi: {result.text.numbers.length ? result.text.numbers.join(", ") : "—"}
                </p>
              </section>
            ) : null}

            {result.send ? (
              <section className="border-t border-white/10 pt-4">
                <h2 className="text-base font-semibold text-white">Za slanje</h2>
                <p className="mt-0.5 text-xs text-white/50">Proverite vrednost; ako nije tačna, ispravite je pre slanja.</p>
                <label className="mt-3 block">
                  <span className="mb-1 block text-xs text-white/60">Za dan (nalog)</span>
                  <input
                    type="date"
                    value={forDate}
                    min={readingDateRange().min}
                    max={readingDateRange().max}
                    disabled={send.state === "sending" || send.state === "sent"}
                    onChange={(e) => setForDate(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-white outline-none focus:border-[#FACC15]"
                  />
                  <span className="mt-1 block text-xs text-white/50">{formatDayLabel(forDate)}</span>
                </label>
                <div className="mt-3 space-y-2">
                  {result.send.map((x) => {
                    const value = parseReadingValue(edits[x.key]);
                    const edited = isEdited(x.prepoznato, value);
                    return (
                      <label key={x.key} className="block">
                        <span className="mb-1 flex items-baseline justify-between text-xs text-white/60">
                          <span>{x.label}</span>
                          {edited ? (
                            <span className="text-amber-300">izmenjeno (prepoznato: {sendText(x) || "—"})</span>
                          ) : null}
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={edits[x.key] ?? ""}
                          disabled={send.state === "sending" || send.state === "sent"}
                          onChange={(e) => setEdits((prev) => ({ ...prev, [x.key]: e.target.value }))}
                          className={
                            "w-full rounded-xl border bg-black/30 px-3 py-2.5 text-right font-mono text-2xl text-white outline-none focus:border-[#FACC15] " +
                            (edits[x.key] && value == null ? "border-red-500/60" : "border-white/10")
                          }
                        />
                      </label>
                    );
                  })}
                </div>
                <button
                  type="button"
                  className={btn("primary", "lg") + " mt-3 w-full"}
                  onClick={sendReadings}
                  disabled={send.state === "sending" || send.state === "sent"}
                >
                  {send.state === "sending" ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : send.state === "sent" ? (
                    <CircleCheck size={18} />
                  ) : (
                    <Send size={18} />
                  )}
                  {send.state === "sending" ? "Šaljem…" : send.state === "sent" ? `${send.message} za ${formatDayLabel(forDate)}` : "Pošalji"}
                </button>
                {send.state === "error" ? <p className="mt-2 text-sm text-red-300">{send.message}</p> : null}
                {result.beer && !chosenBeer && send.state !== "sent" ? (
                  <p className="mt-2 text-xs text-amber-200">Pivo nije izabrano: izaberite ga gore.</p>
                ) : null}
              </section>
            ) : null}

            {SHOW_SCAN_DETAILS ? <p className="text-right text-xs text-white/40">{result.seconds} s</p> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default KonobarScan;
