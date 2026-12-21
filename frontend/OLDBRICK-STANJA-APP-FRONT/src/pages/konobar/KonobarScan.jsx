import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Camera, CircleAlert, Copy, ImageUp, Loader2, ScanLine } from "lucide-react";
import { btn } from "../../components/ui/buttons";
import { cleanOcrText, extractNumbers } from "../../utils/ocrText";
import { extractDigits, fitSize, grayscaleStretch, isDarkBackground, thicken } from "../../utils/imagePrep";
import { matchBeer } from "../../utils/beerMatch";
import { getKonobarBeers } from "../../api/konobarApi";
import BeerChoice from "./BeerChoice.jsx";
import { SINGLE_GUIDE, canUseLiveCamera } from "../../utils/camera";
import CameraCapture from "./CameraCapture.jsx";
import { diag, diagImage, installScanDiag } from "../../utils/scanDiag";
import { loadLastImage, saveLastImage } from "../../utils/lastScanImage";

// Probni skener (task 032): sve se cita u browseru, slika se ne salje na server.
// Vaga + pivo: jedna slika bez okvira; broj i naziv se sami nalaze na slici (utils/sceneText.js).
// Broj: nas citac cifara (utils/digitReader.js, mala CNN trenirana na MNIST-u).
// Naziv piva: tesseract.js + poredjenje sa aktivnim pivima (utils/beerMatch.js).
// Tekst: tesseract.js; jezicki podaci se jednom preuzmu sa CDN-a i kesiraju.

const MAX_SIDE = 1600; // veca slika ne pomaze citanju, a usporava ga

const MODES = [
  { id: "both", label: "Vaga + pivo", action: "Pročitaj vagu i pivo" },
  { id: "digits", label: "Broj", action: "Pročitaj broj" },
  { id: "beer", label: "Naziv piva", action: "Prepoznaj pivo" },
  { id: "text", label: "Tekst", action: "Pročitaj tekst" },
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

// Fajl -> canvas sa slikom smanjenom na MAX_SIDE
async function loadCanvas(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Slika ne može da se otvori."));
      el.src = url;
    });
    const { width, height } = fitSize(img.naturalWidth, img.naturalHeight, MAX_SIDE);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, width, height);
    return { canvas, ctx, width, height };
  } finally {
    URL.revokeObjectURL(url);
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
  const [mode, setMode] = useState(restored ? "digits" : "both");
  // Slike: { scene } (cela slika) ili { main } (isecak iz okvira)
  const [shots, setShots] = useState(() => (restored ? { main: restored } : {}));
  const [previews, setPreviews] = useState(() => (restored ? { main: URL.createObjectURL(restored) } : {}));
  const [processed, setProcessed] = useState({});
  const [enhance, setEnhance] = useState(true);
  const [chosenBeer, setChosenBeer] = useState(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [cameraOpen, setCameraOpen] = useState(false);

  const workerRef = useRef(null);
  const beersRef = useRef(null);
  const cameraInput = useRef(null);
  const galleryInput = useRef(null);

  const sceneMode = mode === "both";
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
    if ((id === "both") !== sceneMode) {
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

  // Cela slika: aplikacija sama nalazi natpise i bira koji je broj sa vage, a koji naziv piva
  async function readScene(file, started) {
    setStatus("Tražim broj i naziv na slici…");
    const [{ ctx, width, height }, scene, { reader, model }, beers] = await Promise.all([
      loadCanvas(file),
      getSceneModule(),
      getDigitModel(),
      loadBeers(),
    ]);
    const candidates = scene.sceneCandidates(ctx.getImageData(0, 0, width, height).data, width, height);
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
      if (mode === "both") {
        const r = await readScene(shots.scene, started);
        if (r.number) out.number = r.number;
        out.beer = r.beer;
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
          hint={sceneMode ? "Uslikajte vagu i papirić sa nazivom piva" : "Broj neka popuni žuti okvir"}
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
            <p className="text-xs text-white/50">
              {restored && shots.main === restored
                ? "Vraćena je poslednja slika (stranica je ponovo učitana)"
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
            <div role="radiogroup" aria-label="Šta je na slici" className="grid grid-cols-4 gap-1 rounded-xl bg-black/30 p-1">
              {MODES.map((m) => (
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
              {[
                ["name", "Pronađen naziv"],
                ["number", "Pronađen broj"],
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
              {sceneMode ? "Uslikajte vagu i papirić sa nazivom piva" : "Još nema slike"}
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
                <h2 className="text-base font-semibold text-white">Pivo</h2>
                <BeerChoice
                  match={result.beer.match}
                  beers={result.beer.beers}
                  chosen={chosenBeer}
                  onChoose={(beer) => {
                    diag("beer-chosen", { beer: beer && beer.nazivPiva, auto: result.beer.match.best && result.beer.match.best.id });
                    setChosenBeer(beer);
                  }}
                />
                <p className="mt-2 truncate text-xs text-white/40">Pročitano: {result.beer.text || "—"}</p>
              </section>
            ) : null}

            {result.number ? (
              <section>
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-base font-semibold text-white">Broj sa vage</h2>
                  <span className="text-xs text-white/50">sigurnost {result.number.confidence}%</span>
                </div>
                <div className="mt-2 rounded-xl bg-black/30 p-3 text-center font-mono text-3xl font-semibold text-white">
                  {result.number.text || "—"}
                </div>
                {result.number.digits.length ? (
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

            <p className="text-right text-xs text-white/40">{result.seconds} s</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default KonobarScan;
