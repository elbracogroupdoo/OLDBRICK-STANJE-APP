import React, { useEffect, useState, useMemo } from "react";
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
import {
  checkKesaCounter,
  counterWarningDetails,
  counterWarningLines,
  COUNTER_HINT,
  checkCounterJumpWithoutPos,
  counterJumpLine,
  JUMP_HINT,
} from "../utils/counterCheck";
import {
  isNoChangeDay,
  NO_CHANGE_TEXT,
  inventoryLikeBeers,
  inventoryLikeText,
} from "../utils/dayCheck";

function SaveDailyReportStates({ idNaloga, onDelete, onSaved, refreshKey }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [values, setValues] = useState({});
  const [articles, setArticles] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [statusType, setStatusType] = useState("SUCCESS");
  const [prosutoKanta, setProsutoKanta] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const [mode, setMode] = useState("create");
  const [dayBeforeState, setDayBeforeState] = useState([]);
  const [prevMap, setPrevMap] = useState({});
  const [statusPopupOpen, setStatusPopupOpen] = useState(false);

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

  function openEditModal() {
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

    setValues(prefill);
    setMode("edit");
    setShowModal(true);
  }
  function openCreateModal() {
    // ako dolazimo iz izmene, ocisti popunjene vrednosti iz izmene
    if (mode === "edit") setValues({});
    setMode("create");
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

  // Brojac kese manji od jucerasnjeg (013) ili skocio bez prodaje na POS-u (015):
  // pitaj pre cuvanja (verovatno nedostaje "Pranje")
  function confirmCounterDecreases() {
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
      parts.push("Brojač je manji od jučerašnjeg:", "", problems.join("\n"), "", COUNTER_HINT, "");
    }
    if (jumps.length > 0) {
      parts.push("Brojač je porastao mnogo više nego što je POS prodao:", "", jumps.join("\n"), "", JUMP_HINT, "");
    }
    parts.push("Da li ipak želiš da sačuvaš?");

    return window.confirm(parts.join("\n"));
  }

  // Nijedno pivo se nije pomerilo od juce (016): pitaj da li je dan zaista bez potrosnje
  function confirmNoChangeDay() {
    const noChange = isNoChangeDay(
      displayArticles.map((b) => ({
        tapCount: getTapCount(b),
        entered: values[b.id],
        prev: prevMap[b.id],
      })),
    );
    return !noChange || window.confirm(NO_CHANGE_TEXT);
  }

  // Vise bureta ima POS = vaga, a juce nisu (017): verovatno popis koji nije evidentiran
  function confirmInventoryLike() {
    const names = inventoryLikeBeers(
      displayArticles.map((b) => ({
        naziv: b.nazivPiva,
        tip: b.tipMerenja,
        entered: values[b.id],
        prev: prevMap[b.id],
      })),
    );
    return names.length === 0 || window.confirm(inventoryLikeText(names));
  }

  async function handleSave() {
    if (!confirmCounterDecreases()) return;
    if (!confirmNoChangeDay()) return;
    if (!confirmInventoryLike()) return;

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
      setStatusPopupOpen(true);
      setTimeout(() => setStatusMessage(""), 3000);
    } catch (err) {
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

  async function handleDelete() {
    const ok = window.confirm(
      "Da li ste sigurni da želite da obrišete ovaj nalog?",
    );
    if (!ok) return;

    try {
      await onDelete(idNaloga);
      setMsg("Nalog je obrisan uspešno!");
    } catch (error) {
      console.error(error);
      setMsg("Greška pri brisanju naloga.");
    }
  }
  async function handleUpdateSave() {
    if (!confirmCounterDecreases()) return;
    if (!confirmNoChangeDay()) return;
    if (!confirmInventoryLike()) return;

    console.log("[BTN] handleSave CALLED", { idNaloga, mode });
    console.log("[BTN] handleUpdateSave CALLED", { idNaloga, mode });
    console.log("EDIT MODE:", mode);
    console.log("VALUES STATE:", values);

    try {
      setLoading(true);
      setMsg("");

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
      setStatusPopupOpen(true);
      setMsg("Izmenjeno i preračunato");
      setShowModal(false);
    } catch (e) {
      console.error(e);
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
      <div className="flex flex-col gap-3 items-center">
        <button
          type="button"
          onClick={openCreateModal}
          disabled={!idNaloga || loading || hasSavedState}
          title={
            hasSavedState
              ? "Stanje je već uneto. Koristi izmenu ili obriši nalog."
              : undefined
          }
          className="w-full max-w-md rounded-lg px-4 py-2 text-lg font-medium bg-yellow-400 text-black transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Unesi dnevno stanje
        </button>

        <button
          onClick={openEditModal}
          disabled={!idNaloga || loading}
          className="w-full max-w-md rounded-lg px-4 py-2 text-lg font-medium bg-yellow-400 text-black transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Izmeni dnevno stanje
        </button>

        <button
          onClick={handleDelete}
          disabled={!idNaloga}
          className="w-full max-w-md rounded-lg px-4 py-2 text-lg font-medium bg-red-500 text-white transition hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Obriši nalog
        </button>
      </div>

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
                     bg-[#1f2937] p-6 shadow-2xl"
          >
            {/* HEADER */}
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-white">
                {mode === "edit"
                  ? "Izmena dnevnog stanja"
                  : "Unos dnevnog stanja"}
              </h2>
              <button
                onClick={() => setIsModalOpen(true)}
                className="rounded-md bg-[#2A2F36] px-4 py-2 text-white hover:opacity-90"
              >
                Dodaj količine
              </button>
              <button
                type="button"
                onClick={handleClearInputs}
                className="mt-4 rounded-lg border border-red-500/40
             px-4 py-2 text-sm text-red-400
             hover:bg-red-500/10 transition"
              >
                Obriši unose
              </button>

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
          bg-[#1f2937] p-4 shadow-2xl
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
                          className="text-xl text-gray-400 transition hover:text-white"
                        >
                          ✕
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
                className="text-gray-400 hover:text-white text-xl"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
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

                const prevTap = (t) =>
                  prev?.prevTocilice?.find((x) => x.tocilica === t)?.start;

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
                    <div className="font-semibold text-white mb-2">
                      {b.nazivPiva}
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
                        <input
                          type="number"
                          placeholder={isKesa ? "BROJAČ" : "VAGA"}
                          value={values[b.id]?.izmereno ?? ""}
                          onChange={(e) =>
                            handleChange(b.id, "izmereno", e.target.value)
                          }
                          onWheel={(e) => e.currentTarget.blur()}
                          className={`rounded bg-white/10 px-3 py-2 text-white
          ${
            isKesa ? "placeholder:text-blue-400" : "placeholder:text-gray-400"
          }`}
                        />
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
                                className="w-full rounded bg-white/10 px-3 py-2 text-white placeholder:text-blue-400"
                              />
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
                        className={`rounded bg-white/10 px-3 py-2 text-white ${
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

                    <div className="mt-2 flex items-center justify-end text-xs text-gray-400">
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
                className="mt-4 w-full rounded-lg bg-[#FACC15] text-black font-semibold
             px-4 py-2 transition hover:bg-[#fde047]
             disabled:opacity-50 disabled:cursor-not-allowed"
              >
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
          <div className="relative z-10 w-full max-w-sm rounded-xl bg-[#111827] p-5 shadow-2xl border border-white/10">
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
                onClick={() => setStatusPopupOpen(false)}
                className="rounded-lg bg-white/10 px-4 py-2 text-sm text-white hover:bg-white/15"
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
