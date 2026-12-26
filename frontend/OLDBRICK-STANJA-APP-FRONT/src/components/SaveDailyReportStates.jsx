import React, { useCallback, useEffect, useState, useMemo } from "react";
import {
  postDailyReportStates,
  getReportStatesById,
  getAllArticles,
  calculateProsutoRazlika,
  calculateProsutoOnly,
  putMeasuredProsuto,
  postCalculatedProsutoForEachBeer,
  deleteDailyReport,
  updateDailyReportStatusAndCalculate,
  updateProsutoKantaAndRecalculate,
  getDayBeforeStates,
  saveDailyBeerShortage,
  getBeerShortageTotalsForNalog,
} from "../api/helpers";
import ProsutoKantaForm from "./ProsutoKantaForm";
import AddQuantityBatch from "./AddQuantityBatch";
import { btn, closeBtn } from "./ui/buttons";
import ConfirmModal from "./ui/ConfirmModal";
import SaveProgress from "./ui/SaveProgress";
import { ClipboardPen, Pencil, Trash2, PackagePlus, Eraser, Save, ScanLine, X } from "lucide-react";
import ScanDailyStateModal from "./ScanDailyStateModal";
import { scanToForm, mergeScan } from "../utils/scanTransfer";
import {
  checkKesaCounter,
  counterWarningDetails,
  counterWarningLines,
  COUNTER_HINT,
  checkCounterJumpWithoutPos,
  counterJumpLine,
  JUMP_HINT,
  scaleConsumption,
} from "../utils/counterCheck";
import {
  isNoChangeDay,
  NO_CHANGE_TEXT,
  inventoryLikeBeers,
  inventoryLikeText,
} from "../utils/dayCheck";

// "2026-12-10" -> "10.12.2026."
function formatDatum(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}.`;
}

function SaveDailyReportStates({
  idNaloga,
  datum,
  onDelete,
  onSaved,
  refreshKey,
}) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [values, setValues] = useState({});
  const [articles, setArticles] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [showScanModal, setShowScanModal] = useState(false);
  const closeScanModal = useCallback(() => setShowScanModal(false), []);
  const [statusMessage, setStatusMessage] = useState("");
  const [statusType, setStatusType] = useState("SUCCESS");
  const [prosutoKanta, setProsutoKanta] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const [mode, setMode] = useState("create");
  const [dayBeforeState, setDayBeforeState] = useState([]);
  const [prevMap, setPrevMap] = useState({});
  const [statusPopupOpen, setStatusPopupOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [confirmAsk, setConfirmAsk] = useState(null); // upozorenje pri cuvanju (027)
  const [saveProgress, setSaveProgress] = useState(null); // null | "running" | "done"
  // prenos sa skenera (042): { scanned: Set("idPiva-tocilica" | "prosuto"), missing: [naziv] }
  const [scanInfo, setScanInfo] = useState(null);

  console.log("SaveDailyReportStates refreshKey:", refreshKey);

  function handleChange(idPiva, field, value) {
    setValues((prev) => ({
      ...prev,
      [idPiva]: {
        ...prev[idPiva],
        [field]: value,
      },
    }));
  }

  function handleTapChange(idPiva, tocilica, value) {
    setValues((prev) => ({
      ...prev,
      [idPiva]: {
        ...prev[idPiva],
        tocilice: {
          ...(prev[idPiva]?.tocilice ?? {}),
          [tocilica]: value,
        },
      },
    }));
  }

  // Vraca popunjene brojace po tocilicama (ili prazan niz)
  function parseTocilice(v) {
    const raw = v?.tocilice;
    if (!raw) return [];
    return Object.entries(raw)
      .filter(([, x]) => x !== "" && x != null)
      .map(([t, x]) => ({ tocilica: Number(t), izmereno: Number(x) }));
  }

  // vec upisano stanje kao polja forme (za izmenu)
  function editPrefill() {
    const prefill = {};
    items.forEach((x) => {
      prefill[x.idPiva] = {
        izmereno: x.vagaEnd ?? "",
        stanjeUProgramu: x.posEnd ?? "",
        tocilice:
          x.tocilice && x.tocilice.length > 1
            ? Object.fromEntries(
                x.tocilice.map((t) => [t.tocilica, t.end ?? ""]),
              )
            : undefined,
      };
    });
    return prefill;
  }

  function openEditModal() {
    setValues(editPrefill());
    setScanInfo(null);
    setMode("edit");
    setShowModal(true);
  }
  function openCreateModal() {
    // ako dolazimo iz izmene, ocisti popunjene vrednosti iz izmene
    if (mode === "edit") setValues({});
    setScanInfo(null);
    setMode("create");
    setShowModal(true);
  }

  // Task 042: skenirane vrednosti u formu (unos, ili izmena ako je stanje vec upisano).
  // Menjaju se samo VAGA/BROJAC i prosuto; PROGRAM admin upisuje, cuva se kao i do sada.
  function handleTransfer(rows) {
    const f = scanToForm(rows);
    const base = hasSavedState ? editPrefill() : mode === "edit" ? {} : values;
    setValues(mergeScan(base, f.beers));
    if (f.prosuto != null) setProsutoKanta(f.prosuto);
    setScanInfo({ scanned: new Set(f.scanned), missing: f.missing });
    setMode(hasSavedState ? "edit" : "create");
    setShowScanModal(false);
    setShowModal(true);
  }

  async function refreshStates() {
    if (!idNaloga) return;

    const res = await getReportStatesById(idNaloga);
    setItems(res.items);
    const arr = await getDayBeforeStates(idNaloga);
    setDayBeforeState(arr);
    setPrevMap(Object.fromEntries(arr.map((x) => [x.idPiva, x])));
  }

  // Upozorenja pri cuvanju idu kroz ConfirmModal (027) umesto window.confirm.
  // Vraca Promise<boolean>: true = korisnik je potvrdio.
  function askConfirm(opts) {
    return new Promise((resolve) => setConfirmAsk({ ...opts, resolve }));
  }

  function answerConfirm(ok) {
    confirmAsk?.resolve(ok);
    setConfirmAsk(null);
  }

  // Brojac kese manji od jucerasnjeg (013) ili skocio bez prodaje na POS-u (015):
  // pitaj pre cuvanja (verovatno nedostaje "Pranje")
  async function confirmCounterDecreases() {
    const problems = [];
    const jumps = [];
    for (const b of displayArticles) {
      const args = {
        isKesa: (b.tipMerenja || "").trim().toLowerCase() === "kesa",
        tapCount: getTapCount(b),
        entered: values[b.id],
        prev: prevMap[b.id],
      };
      const warnings = checkKesaCounter(args);
      if (warnings.length > 0) {
        problems.push(`• ${b.nazivPiva}: ${counterWarningLines(warnings).join("; ")}`);
      }
      const jump = checkCounterJumpWithoutPos(args);
      if (jump) jumps.push(`• ${b.nazivPiva}: ${counterJumpLine(jump)}`);
    }
    if (problems.length === 0 && jumps.length === 0) return true;

    const parts = [];
    if (problems.length > 0) {
      parts.push("Brojač je manji od jučerašnjeg:", problems.join("\n"), "", COUNTER_HINT, "");
    }
    if (jumps.length > 0) {
      parts.push("Brojač je porastao mnogo više nego što je POS prodao:", jumps.join("\n"), "", JUMP_HINT, "");
    }

    return askConfirm({
      title: "Proveri brojače",
      message: parts.join("\n").trim(),
      details: "Da li ipak želiš da sačuvaš?",
      confirmLabel: "Ipak sačuvaj",
      cancelLabel: "Vrati se",
    });
  }

  // Nijedno pivo se nije pomerilo od juce (016): pitaj da li je dan zaista bez potrosnje
  async function confirmNoChangeDay() {
    const noChange = isNoChangeDay(
      displayArticles.map((b) => ({
        tapCount: getTapCount(b),
        entered: values[b.id],
        prev: prevMap[b.id],
      })),
    );
    if (!noChange) return true;
    return askConfirm({
      title: "Dan bez potrošnje?",
      message: NO_CHANGE_TEXT,
      confirmLabel: "Da, sačuvaj",
      cancelLabel: "Vrati se",
    });
  }

  // Vise bureta ima POS = vaga, a juce nisu (017): verovatno popis koji nije evidentiran
  async function confirmInventoryLike() {
    const names = inventoryLikeBeers(
      displayArticles.map((b) => ({
        naziv: b.nazivPiva,
        tip: b.tipMerenja,
        entered: values[b.id],
        prev: prevMap[b.id],
      })),
    );
    if (names.length === 0) return true;
    return askConfirm({
      title: "Da li je danas rađen popis?",
      message: inventoryLikeText(names),
      confirmLabel: "Nije, sačuvaj",
      cancelLabel: "Jeste, ne čuvaj",
    });
  }

  async function handleSave() {
    if (!(await confirmCounterDecreases())) return;
    if (!(await confirmNoChangeDay())) return;
    if (!(await confirmInventoryLike())) return;

    for (const b of displayArticles) {
      const n = getTapCount(b);
      if (n > 1) {
        const filled = parseTocilice(values[b.id]).length;
        if (filled > 0 && filled < n) {
          setStatusType("error");
          setStatusMessage(`${b.nazivPiva}: unesi brojač za sve točilice.`);
          return;
        }
      }
    }

    setLoading(true);
    setStatusMessage("");
    setSaveProgress("running");
    const debugAllFields = displayArticles.map((b) => {
      const v = values[b.id];

      return {
        beerId: b.id,
        naziv: b.nazivPiva,
        izmerenoRaw: v?.izmereno,
        stanjeUProgramuRaw: v?.stanjeUProgramu,
        izmerenoZaSlanje:
          v?.izmereno === "" || v?.izmereno == null ? null : Number(v.izmereno),
        stanjeUProgramuZaSlanje:
          v?.stanjeUProgramu === "" || v?.stanjeUProgramu == null
            ? null
            : Number(v.stanjeUProgramu),
        prikazaniPrethodniPos: prevMap[b.id]?.prevPos,
        prikazanaPrethodnaVaga: prevMap[b.id]?.prevVaga,
      };
    });

    console.table(debugAllFields);
    try {
      // 1) Payload za piva (filter da ne šalješ NaN)
      const dataToSend = Object.entries(values)
        .map(([idPiva, v]) => {
          const taps = parseTocilice(v);
          const hasTaps = taps.length > 0;
          return {
            beerId: Number(idPiva),
            izmereno: hasTaps
              ? null
              : v?.izmereno === ""
                ? null
                : Number(v?.izmereno),
            stanjeUProgramu:
              v?.stanjeUProgramu === "" ? null : Number(v?.stanjeUProgramu),
            ...(hasTaps ? { tocilice: taps } : {}),
          };
        })

        .filter(
          (x) =>
            Number.isFinite(x.beerId) &&
            (x.izmereno === null || Number.isFinite(x.izmereno)) &&
            (x.stanjeUProgramu === null || Number.isFinite(x.stanjeUProgramu)),
        );

      console.log("[SAVE] postDailyReportStates payload:", dataToSend);
      console.log(
        "[SAVE] payload sample",
        dataToSend[0],
        "keys:",
        Object.keys(dataToSend[0] ?? {}),
      );
      await postDailyReportStates(idNaloga, dataToSend);
      console.log("[SAVE] postDailyReportStates OK");

      // 2) Prosuto kanta (šalji samo ako je uneto)
      const rawProsuto = (prosutoKanta ?? "").toString().trim();
      if (rawProsuto !== "") {
        const proKanta = Number(rawProsuto);

        if (!Number.isFinite(proKanta) || proKanta < 0) {
          setSaveProgress(null);
          setStatusType("error");
          setStatusMessage("Prosuto (kanta) mora biti broj >= 0.");
          return;
        }

        console.log("[SAVE] putMeasuredProsuto:", proKanta);
        await putMeasuredProsuto(idNaloga, proKanta);
        console.log("[SAVE] putMeasuredProsuto OK");
      } else {
        console.log("[SAVE] prosutoKanta preskočeno (prazno)");
      }

      // 3) Calculate prosuto
      console.log("[SAVE] calculateProsutoOnly start");
      await calculateProsutoOnly(idNaloga);
      console.log("[SAVE] calculateProsutoOnly OK");

      console.log("[SAVE] calculateProsutoRazlika start");
      await calculateProsutoRazlika(idNaloga);
      console.log("[SAVE] calculateProsutoRazlika OK");

      console.log("[SAVE] saveDailyBeerShortage start");
      await saveDailyBeerShortage(idNaloga);
      console.log("[SAVE] saveDailyBeerShortage OK");

      onSaved?.();

      setStatusType("SUCCESS");
      setStatusMessage("SAČUVANO USPEŠNO");
      // umesto popup-a "Uspeh": krug se dopuni i prikaze kvacicu, a forma se zatvara (027)
      setSaveProgress("done");
      setShowModal(false);
      // osvezi uneta stanja da "Unesi dnevno stanje" postane iskljuceno (nema duplog unosa)
      refreshStates().catch(console.error);
      setTimeout(() => setStatusMessage(""), 3000);
    } catch (err) {
      setSaveProgress(null);
      // najbitnije: loguj server response ako postoji (axios)
      console.error(
        "[SAVE] FAILED:",
        err?.response?.status,
        err?.response?.data || err,
      );

      setStatusType("error");
      setStatusMessage("Greška pri čuvanju. Pokušaj ponovo.");
      setTimeout(() => setStatusMessage(""), 3000);
    } finally {
      setLoading(false);
    }
  }

  function handleDelete() {
    setDeleteError("");
    setConfirmDeleteOpen(true);
  }

  async function handleConfirmDelete() {
    try {
      setDeleting(true);
      setDeleteError("");
      await onDelete(idNaloga);
      setConfirmDeleteOpen(false);
      setMsg("Nalog je obrisan uspešno!");
    } catch (error) {
      console.error(error);
      setDeleteError("Greška pri brisanju naloga. Pokušaj ponovo.");
    } finally {
      setDeleting(false);
    }
  }
  async function handleUpdateSave() {
    if (!(await confirmCounterDecreases())) return;
    if (!(await confirmNoChangeDay())) return;
    if (!(await confirmInventoryLike())) return;

    console.log("[BTN] handleSave CALLED", { idNaloga, mode });
    console.log("[BTN] handleUpdateSave CALLED", { idNaloga, mode });
    console.log("EDIT MODE:", mode);
    console.log("VALUES STATE:", values);

    try {
      setLoading(true);
      setMsg("");
      setSaveProgress("running");

      const payload = Object.entries(values).map(([idPiva, v]) => {
        const taps = parseTocilice(v);
        const hasTaps = taps.length > 0;
        return {
          idPiva: Number(idPiva),
          izmereno: hasTaps
            ? null
            : v.izmereno === ""
              ? null
              : Number(v.izmereno),
          stanjeUProgramu:
            v.stanjeUProgramu === "" ? null : Number(v.stanjeUProgramu),
          ...(hasTaps ? { tocilice: taps } : {}),
        };
      });

      const result = await updateDailyReportStatusAndCalculate(
        idNaloga,
        payload,
      );

      const proKanta = Number(prosutoKanta);
      console.log(
        "prosutoKanta raw:",
        prosutoKanta,
        "num:",
        Number(prosutoKanta),
      );

      const raw = (prosutoKanta ?? "").toString().trim();

      if (raw !== "") {
        const proKanta = Number(raw);

        if (!Number.isFinite(proKanta) || proKanta < 0) {
          setSaveProgress(null);
          setMsg("Prosuto mora biti broj >= 0 ");
          return;
        }

        const resultAfterKanta = await updateProsutoKantaAndRecalculate(
          idNaloga,
          proKanta,
        );
        setItems(resultAfterKanta.items);
      } else {
        setItems(result.items);
      }

      await saveDailyBeerShortage(idNaloga);
      await getBeerShortageTotalsForNalog(idNaloga);

      onSaved?.();
      setStatusType("SUCCESS");
      setSaveProgress("done");
      setMsg("Izmenjeno i preračunato");
      setShowModal(false);
    } catch (e) {
      console.error(e);
      setSaveProgress(null);
      setMsg("Greška pri izmeni");
      setStatusType("error");
      setStatusPopupOpen(true);
    } finally {
      setLoading(false);
    }
  }

  function handleClearInputs() {
    setValues({});
    localStorage.removeItem(STORAGE_KEY);
  }

  useEffect(() => {
    getAllArticles().then(setArticles).catch(console.error);
  }, [refreshKey]);

  useEffect(() => {
    if (!idNaloga) return;

    setLoading(true);
    getReportStatesById(idNaloga)
      .then((res) => {
        setItems(res.items);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [idNaloga]);

  useEffect(() => {
    console.log("REFETCH daybefore", { idNaloga, refreshKey });
    if (!idNaloga) return;

    getDayBeforeStates(idNaloga)
      .then((arr) => {
        setDayBeforeState(arr);
        const map = Object.fromEntries(arr.map((x) => [x.idPiva, x]));
        setPrevMap(map);
      })
      .catch(console.error);
  }, [idNaloga, refreshKey]);

  const STORAGE_KEY = `daily-values-${idNaloga}`;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setValues(JSON.parse(raw));
    } catch {}
  }, [idNaloga]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(values));
    } catch {}
  }, [values, idNaloga]);

  useEffect(() => {
    setMode("create");
    setValues({});
    setProsutoKanta("");
    setMsg("");
    setScanInfo(null);
  }, [idNaloga]);

  const articleOrder = [
    "Stara cigla svetla",
    "Stara cigla IPA",
    // "Nektar",
    "Haineken",
    "Paulaner svetli",
    "Paulaner psenica",
    "Kozel tamno",
    "Blank",
    "Tuborg",
    "Lav",
    "Kafa",
  ];

  const displayArticles = React.useMemo(() => {
    return [...articles]
      .filter((a) => a.isActive)
      .sort((a, b) => {
        const ia = articleOrder.indexOf(a.nazivPiva);
        const ib = articleOrder.indexOf(b.nazivPiva);

        if (ia === -1 && ib === -1) return 0;
        if (ia === -1) return 1;
        if (ib === -1) return -1;

        return ia - ib;
      });
  }, [articles]);
  const itemsById = useMemo(
    () => Object.fromEntries(items.map((x) => [x.idPiva, x])),
    [items],
  );

  // Koliko tocilica da prikazem za pivo u formi
  function getTapCount(b) {
    const kesa = (b.tipMerenja || "").trim().toLowerCase() === "kesa";
    if (!kesa) return 1;
    if (mode === "edit") {
      const t = itemsById[b.id]?.tocilice;
      return t && t.length > 1 ? t.length : 1;
    }
    return Math.max(b.brojTocilica ?? 1, 1);
  }

  const hasSavedState = items.length > 0;
  const isKesa = items.tipmerenja;

  return (
    <div className="mt-4">
      {/* Trigger button */}
      <div className="mx-auto grid w-full max-w-lg grid-cols-2 gap-2">
        <button
          type="button"
          onClick={openCreateModal}
          disabled={!idNaloga || loading || hasSavedState}
          title={
            hasSavedState
              ? "Stanje je već uneto. Koristi izmenu ili obriši nalog."
              : undefined
          }
          className={btn("primary", "lg")}
        >
          <ClipboardPen size={20} />
          Unesi dnevno stanje (ručno)
        </button>

        {/* Task 038: pregled onoga sto su konobari skenirali za ovaj dan (za sada samo prikaz) */}
        <button
          type="button"
          onClick={() => setShowScanModal(true)}
          disabled={!idNaloga || !datum}
          className={btn("secondary", "lg")}
        >
          <ScanLine size={20} className="text-[#FACC15]" />
          Unos dnevnog stanja (skener)
        </button>

        <button
          type="button"
          onClick={openEditModal}
          disabled={!idNaloga || loading}
          className={btn("secondary", "lg")}
        >
          <Pencil size={18} className="text-yellow-300" />
          Izmeni stanje
        </button>

        <button
          type="button"
          onClick={handleDelete}
          disabled={!idNaloga}
          className={btn("danger", "lg")}
        >
          <Trash2 size={18} />
          Obriši nalog
        </button>
      </div>

      <ConfirmModal
        open={confirmDeleteOpen}
        title="Obrisati nalog?"
        message={
          datum ? (
            <>
              Nalog za <span className="font-semibold">{formatDatum(datum)}</span>{" "}
              biće obrisan.
            </>
          ) : (
            "Izabrani nalog biće obrisan."
          )
        }
        details="Brišu se i uneta stanja i dodate količine za taj dan. Ovo se ne može poništiti."
        confirmLabel="Obriši nalog"
        busy={deleting}
        error={deleteError}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteOpen(false)}
      />

      <ConfirmModal
        open={!!confirmAsk}
        variant="warning"
        title={confirmAsk?.title}
        message={confirmAsk?.message}
        details={confirmAsk?.details}
        confirmLabel={confirmAsk?.confirmLabel}
        cancelLabel={confirmAsk?.cancelLabel}
        onConfirm={() => answerConfirm(true)}
        onCancel={() => answerConfirm(false)}
      />

      {showScanModal ? (
        <ScanDailyStateModal
          datum={datum}
          onClose={closeScanModal}
          onTransfer={handleTransfer}
          hasSavedState={hasSavedState}
        />
      ) : null}

      {saveProgress ? (
        <SaveProgress
          status={saveProgress}
          runningText={mode === "edit" ? "Čuvam izmene…" : "Upisujem stanje…"}
          doneText={mode === "edit" ? "Izmene sačuvane" : "Stanje upisano"}
          onFinished={() => setSaveProgress(null)}
        />
      ) : null}

      {/* MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          {/* BACKDROP */}
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setShowModal(false)}
          />

          {/* MODAL WINDOW */}
          <div
            className="relative z-10 w-full max-w-5xl max-h-[85vh]
                     overflow-y-auto rounded-xl
                     bg-[#20242B] p-6 shadow-2xl"
          >
            {/* HEADER */}
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-white">
                {mode === "edit"
                  ? "Izmena dnevnog stanja"
                  : "Unos dnevnog stanja"}
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(true)}
                  className={btn("secondary")}
                >
                  <PackagePlus size={18} className="text-green-300" />
                  Dodaj količine
                </button>
                <button
                  type="button"
                  onClick={handleClearInputs}
                  className={btn("danger")}
                >
                  <Eraser size={18} />
                  Obriši unose
                </button>
              </div>

              {isModalOpen && (
                <div className="fixed inset-0 ">
                  <div
                    className="absolute inset-0 bg-black/50 backdrop-blur-sm"
                    onClick={() => setIsModalOpen(false)}
                  />

                  <div className="relative z-10 flex min-h-full items-end justify-center p-3 sm:items-center sm:p-6">
                    <div
                      className="
          w-full max-w-4xl
          max-h-[90vh] overflow-y-auto
          rounded-2xl border border-white/10
          bg-[#20242B] p-4 shadow-2xl
          sm:p-6
        "
                    >
                      <div className="mb-4 flex items-center justify-between">
                        <h3 className="text-base font-semibold text-white sm:text-lg">
                          Dodavanje količina
                        </h3>

                        <button
                          type="button"
                          onClick={() => setIsModalOpen(false)}
                          className={closeBtn}
                          aria-label="Zatvori"
                        >
                          <X size={20} />
                        </button>
                      </div>

                      <AddQuantityBatch
                        idNaloga={idNaloga}
                        articles={articles}
                        onUpdated={refreshStates}
                      />
                    </div>
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className={closeBtn}
                aria-label="Zatvori"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4">
              {scanInfo ? (
                <div className="rounded-lg border border-[#FACC15]/30 bg-[#FACC15]/10 px-3 py-2 text-left text-xs text-white/80">
                  <div className="flex items-center gap-1.5 font-semibold text-[#FACC15]">
                    <ScanLine size={14} />
                    Preneto sa skenera: {scanInfo.scanned.size}{" "}
                    {scanInfo.scanned.size === 1 ? "vrednost" : "vrednosti"}
                  </div>
                  <div className="mt-1">
                    Upiši PROGRAM za svako pivo i proveri vrednosti, pa{" "}
                    {mode === "edit" ? "„Sačuvaj izmene“" : "„Sačuvaj stanje“"}.
                  </div>
                  {scanInfo.missing.length > 0 ? (
                    <div className="mt-1 text-amber-200">
                      Nije poslato: {scanInfo.missing.join(", ")}. Upiši ručno ili uzmi jučerašnju vrednost (↺).
                    </div>
                  ) : null}
                </div>
              ) : null}
              {displayArticles.map((b) => {
                const isKesa =
                  (b.tipMerenja || "").trim().toLowerCase() === "kesa";
                const tapCount = getTapCount(b);
                const prev = prevMap[b.id]; // JUCERASNJE VREDNOSTI ZA SVAKO PIVO
                const vagaDanas = Number(values[b.id]?.izmereno);
                const posDanas = Number(values[b.id]?.stanjeUProgramu);

                const razlikaPos =
                  prev?.prevPos != null && !Number.isNaN(posDanas)
                    ? Number(prev.prevPos) - posDanas
                    : null;

                const razlikaVaga = scaleConsumption({
                  isKesa,
                  tapCount,
                  entered: values[b.id],
                  prev,
                });

                const prevTap = (t) =>
                  prev?.prevTocilice?.find((x) => x.tocilica === t)?.start;

                // prenos sa skenera (042): polje sa skenera je obelezeno; za neposlato prazno
                // polje nudi se jucerasnja vrednost (mozda nije bilo prodaje)
                const fromScan = (t) => !!scanInfo?.scanned.has(`${b.id}-${t}`);
                const anyFromScan = Array.from({ length: tapCount }, (_, i) => i + 1).some(fromScan);
                const scanRing = (t) => (fromScan(t) ? " ring-1 ring-[#FACC15]/60" : "");
                const prevValueTap = (t) => (tapCount === 1 ? prev?.prevVaga : prevTap(t));
                const currentTap = (t) =>
                  tapCount === 1 ? values[b.id]?.izmereno : values[b.id]?.tocilice?.[t];
                const prevOffer = (t) => {
                  const cur = currentTap(t);
                  const p = prevValueTap(t);
                  if (!scanInfo || fromScan(t) || (cur !== "" && cur != null) || p == null) return null;
                  return (
                    <button
                      type="button"
                      onClick={() =>
                        tapCount === 1
                          ? handleChange(b.id, "izmereno", String(p))
                          : handleTapChange(b.id, t, String(p))
                      }
                      className="mt-1 rounded-md border border-white/15 px-2 py-0.5 text-[11px] text-white/70 hover:border-[#FACC15]/60 hover:text-white"
                      title="Nije skenirano: upiši jučerašnju vrednost"
                    >
                      ↺ juče: {Number(p).toFixed(2)}
                    </button>
                  );
                };

                const counterWarnings = checkKesaCounter({
                  isKesa,
                  tapCount,
                  entered: values[b.id],
                  prev,
                });

                const counterJump = checkCounterJumpWithoutPos({
                  isKesa,
                  tapCount,
                  entered: values[b.id],
                  prev,
                });

                return (
                  <div
                    key={b.id}
                    className="rounded-lg border border-white/10 p-3"
                  >
                    <div className="font-semibold text-white mb-2 flex items-center gap-2">
                      {b.nazivPiva}
                      {anyFromScan ? (
                        <span className="inline-flex items-center gap-1 rounded bg-[#FACC15]/15 px-1.5 py-0.5 text-[10px] font-medium text-[#FACC15]">
                          <ScanLine size={11} />
                          skener
                        </span>
                      ) : null}
                    </div>

                    {tapCount === 1 && (
                      <div className="mb-2 flex items-center justify-between text-xs text-gray-400">
                        <span>
                          Prethodni dan {isKesa ? "BROJAČ" : "VAGA"}:{" "}
                          <span className="text-gray-200 font-medium">
                            {prev?.prevVaga != null
                              ? Number(prev.prevVaga).toFixed(2)
                              : "—"}
                          </span>
                        </span>

                        <span>
                          Prethodni dan PROGRAM:{" "}
                          <span className="text-gray-200 font-medium">
                            {prev?.prevPos != null
                              ? Number(prev.prevPos).toFixed(2)
                              : "—"}
                          </span>
                        </span>
                      </div>
                    )}

                    {tapCount > 1 && (
                      <div className="mb-2 text-xs text-gray-400">
                        Prethodni dan PROGRAM:{" "}
                        <span className="text-gray-200 font-medium">
                          {prev?.prevPos != null
                            ? Number(prev.prevPos).toFixed(2)
                            : "—"}
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-3">
                      {tapCount === 1 ? (
                        <div className="flex flex-col items-start">
                          <input
                            type="number"
                            placeholder={isKesa ? "BROJAČ" : "VAGA"}
                            value={values[b.id]?.izmereno ?? ""}
                            onChange={(e) =>
                              handleChange(b.id, "izmereno", e.target.value)
                            }
                            onWheel={(e) => e.currentTarget.blur()}
                            className={`w-full rounded bg-white/10 px-3 py-2 text-white
          ${
            isKesa ? "placeholder:text-blue-400" : "placeholder:text-gray-400"
          }${scanRing(1)}`}
                          />
                          {prevOffer(1)}
                        </div>
                      ) : (
                        Array.from({ length: tapCount }, (_, i) => i + 1).map(
                          (t) => (
                            <div key={t}>
                              <div className="mb-1 text-xs text-gray-400">
                                Točilica {t} · juče:{" "}
                                <span className="text-gray-200 font-medium">
                                  {prevTap(t) != null
                                    ? Number(prevTap(t)).toFixed(2)
                                    : "—"}
                                </span>
                              </div>
                              <input
                                type="number"
                                placeholder={`BROJAČ T${t}`}
                                value={values[b.id]?.tocilice?.[t] ?? ""}
                                onChange={(e) =>
                                  handleTapChange(b.id, t, e.target.value)
                                }
                                onWheel={(e) => e.currentTarget.blur()}
                                className={`w-full rounded bg-white/10 px-3 py-2 text-white placeholder:text-blue-400${scanRing(t)}`}
                              />
                              {prevOffer(t)}
                            </div>
                          ),
                        )
                      )}

                      <input
                        type="number"
                        placeholder="PROGRAM"
                        value={values[b.id]?.stanjeUProgramu ?? ""}
                        onChange={(e) =>
                          handleChange(b.id, "stanjeUProgramu", e.target.value)
                        }
                        onWheel={(e) => e.currentTarget.blur()}
                        className={`self-start rounded bg-white/10 px-3 py-2 text-white ${
                          tapCount > 1 ? "col-span-2" : ""
                        }`}
                      />
                    </div>

                    {counterWarnings.length > 0 && (
                      <div
                        role="alert"
                        className="mt-2 rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
                      >
                        <div className="font-semibold">
                          ⚠ Brojač je manji od jučerašnjeg
                        </div>
                        <ul className="mt-1 list-disc pl-4">
                          {counterWarningDetails(counterWarnings).map((line) => (
                            <li key={line}>{line}</li>
                          ))}
                        </ul>
                        <div className="mt-1">{COUNTER_HINT}</div>
                      </div>
                    )}

                    {counterJump && (
                      <div
                        role="alert"
                        className="mt-2 rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
                      >
                        <div className="font-semibold">
                          ⚠ Brojač je porastao mnogo više nego što je POS prodao
                        </div>
                        <div className="mt-1">{counterJumpLine(counterJump)}</div>
                        <div className="mt-1">{JUMP_HINT}</div>
                      </div>
                    )}

                    <div className="mt-2 flex items-center justify-between text-xs text-gray-400">
                      <span>
                        Potrošnja {isKesa ? "BROJAČ" : "VAGA"}:{" "}
                        <span className="text-gray-200 font-medium">
                          {razlikaVaga != null ? razlikaVaga.toFixed(2) : "—"}
                        </span>
                      </span>
                      <span>
                        Potrošnja POS:{" "}
                        <span className="text-gray-200 font-medium">
                          {razlikaPos != null ? razlikaPos.toFixed(2) : "—"}
                        </span>
                      </span>
                    </div>
                  </div>
                );
              })}

              <ProsutoKantaForm
                idNaloga={idNaloga}
                onChange={setProsutoKanta}
                value={prosutoKanta}
              />
              {scanInfo?.scanned.has("prosuto") ? (
                <div className="-mt-3 flex items-center gap-1 text-left text-[11px] text-[#FACC15]">
                  <ScanLine size={11} />
                  prosuto sa skenera (litri)
                </div>
              ) : null}
              {statusMessage && (
                <div
                  className={[
                    "rounded-lg px-3 py-2 text-sm border",
                    statusType === "SUCCESS"
                      ? "bg-green-500/10 text-green-300 border-green-500/20"
                      : "bg-red-500/10 text-red-300 border-red-500/20",
                  ].join(" ")}
                >
                  {statusMessage}
                </div>
              )}

              <button
                type="button"
                disabled={Object.keys(values).length === 0 || loading}
                onClick={mode === "edit" ? handleUpdateSave : handleSave}
                className={`mt-4 w-full ${btn("primary", "lg")}`}
              >
                <Save size={18} />
                {mode === "edit" ? "Sačuvaj izmene" : "Sačuvaj stanje"}
              </button>
            </div>
          </div>
        </div>
      )}
      {statusPopupOpen && (
        <div className="fixed inset-0 z-50  flex items-center justify-center">
          {/* blur backdrop */}
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setStatusPopupOpen(false)}
          />
          {/* popup */}
          <div className="relative z-10 w-full max-w-sm rounded-xl bg-[#20242B] p-5 shadow-2xl border border-white/10">
            <div className="text-white font-semibold text-base">
              {statusType === "SUCCESS" ? "Uspeh ✅" : "Greška ❌"}
            </div>

            <div className="mt-2 text-white/80 text-sm">
              {mode === "edit"
                ? statusType === "SUCCESS"
                  ? "Izmene su uspešno sačuvane i preračunate."
                  : "Greška pri izmeni dnevnog stanja."
                : statusType === "SUCCESS"
                  ? "Dnevno stanje je uspešno sačuvano."
                  : "Greška pri čuvanju dnevnog stanja."}
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setStatusPopupOpen(false)}
                className={`min-w-20 ${btn("secondary")}`}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SaveDailyReportStates;
