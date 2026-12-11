import { useState, useEffect } from "react";
import DailyReportPreview from "../components/DailyReportPreview";
import Calendar from "../components/Calendar";
import {
  createNalogByDate,
  getNalogByDate,
  createInventoryReset,
  deleteDailyReport,
  getKesaItemsForDate,
} from "../api/helpers";
import SaveDailyReportStates from "../components/SaveDailyReportStates";
import CleaningSnapshotsModal from "../components/ClearingSnapshotsModal";
import AddBeerModal from "../components/AddBeerModal";
import ManageBeersModal from "../components/ManageBeersModal";
import {
  Droplets,
  Plus,
  Settings2,
  ClipboardCheck,
  CheckCircle2,
} from "lucide-react";
import { btn } from "../components/ui/buttons";
import {
  ModalHeader,
  modalBackdrop,
  modalPanel,
  inputCls,
  labelCls,
} from "../components/ui/modal";

function ActionButton({ icon, label, onClick, disabled, title }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={btn("secondary")}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function DailyReports() {
  const [datum, setDatum] = useState("");
  const [idNaloga, setIdNaloga] = useState(null);
  const [statusMessageForNalog, setStatusMessageForNalog] = useState("");
  const [isInvOpen, setIsInvOpen] = useState(false);
  const [invDate, setInvDate] = useState(""); // "YYYY-MM-DD"
  const [invNote, setInvNote] = useState("");
  const [invLoading, setInvLoading] = useState(false);
  const [invStatus, setInvStatus] = useState(""); // poruka u modalu
  const [showInvSuccess, setShowInvSuccess] = useState(false);
  const [calendarPatch, setCalendarPatch] = useState(null);
  const [kesaItems, setKesaItems] = useState([]);
  const [kesaPos, setKesaPos] = useState({});
  const [kesaLoading, setKesaLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [pending, setPending] = useState(0);
  const [isCleaningOpen, setIsCleaningOpen] = useState(false);
  const [isReportCalculated, setIsReportCalculated] = useState(false);
  const [isAddBeerModalOpen, setIsAddBeerModalOpen] = useState(false);
  const [isManageBeersModalOpen, setIsManageBeersModalOpen] = useState(false);
  const [creating, setCreating] = useState(null); // { datum, status: "running" | "done" | "error" }

  const begin = () => setPending((p) => p + 1);
  const end = () => setPending((p) => Math.max(0, p - 1));

  const isGlobalLoading = pending > 0;
  const cleaningDisabled = !idNaloga || isReportCalculated;

  useEffect(() => {
    console.log("refreshKey changed:", refreshKey);
  }, [refreshKey]);

  // Kruzic na kalendaru zavrsava samo za datum za koji je i pokrenut
  // (korisnik je u medjuvremenu mogao da klikne drugi datum).
  function finishCreating(datum, status) {
    setCreating((c) => (c?.datum === datum ? { ...c, status } : c));
  }

  async function handleGetOrCreateNalog(datum) {
    try {
      const existing = await getNalogByDate(datum);

      // Ako postoji — samo setujemo idNaloga i (opciono) patchujemo kalendar
      if (existing?.idNaloga) {
        setIdNaloga(existing.idNaloga);

        setCalendarPatch({ type: "add", datum, idNaloga: existing.idNaloga });
        finishCreating(datum, "done");

        return;
      }

      // Ako ne postoji — kreirajmo
      const res = await createNalogByDate(datum);
      setIdNaloga(res.idNaloga);

      //  odmah obojimo datum
      setCalendarPatch({ type: "add", datum, idNaloga: res.idNaloga });
      finishCreating(datum, "done");
    } catch (err) {
      console.error(err);
      finishCreating(datum, "error");
    }
  }
  async function handleDeleteNalog(idNaloga) {
    try {
      if (!idNaloga) return;

      await deleteDailyReport(idNaloga);

      setCalendarPatch({ type: "remove", idNaloga });
      setIdNaloga(null);
      // Obrisan nalog vise nije izabran: ponistavamo i izabrani datum na kalendaru
      setDatum("");
      setCreating(null);
    } catch (err) {
      console.error(err);
      throw err;
    }
  }

  async function handleCalendarChange(datum, meta) {
    setDatum(datum);
    // Kruzic samo kad za datum jos nema naloga (kreira se novi)
    setCreating(meta?.hasReport ? null : { datum, status: "running" });
    handleGetOrCreateNalog(datum);
  }
  function handleKesaChange(idPiva, value) {
    setKesaPos((prev) => ({ ...prev, [idPiva]: value }));
  }

  console.log("URL", import.meta.env.VITE_API_BASE_URL);

  function openInventoryModal() {
    const d =
      typeof datum === "string"
        ? datum
        : (datum?.toISOString?.().slice(0, 10) ?? "");

    setInvDate(d);
    setInvNote("");
    setInvStatus("");
    setIsInvOpen(true);
  }

  async function submitInventoryReset() {
    try {
      setInvLoading(true);
      setInvStatus("");

      if (!invDate) {
        setInvStatus("Izaberi datum popisa.");
        return;
      }
      const isKesaValid =
        kesaItems.length === 0 ||
        kesaItems.every((x) => {
          const raw = (kesaPos[x.idPiva] ?? "").toString().trim();
          const num = Number(raw);
          return raw !== "" && Number.isFinite(num) && num >= 0;
        });

      if (!isKesaValid) {
        setInvStatus("Moraš uneti POS vrednosti za sva KESA piva.");
        return;
      }

      const payload = {
        datumPopisa: invDate,
        napomena: (invNote || "").trim(),
        kesaPosOverrides: kesaItems.map((x) => ({
          idPiva: x.idPiva,
          posValue: Number((kesaPos[x.idPiva] ?? "").toString().trim()),
        })),
      };

      await createInventoryReset(payload);

      setIsInvOpen(false);
      setShowInvSuccess(true);
    } catch (e) {
      console.error(e);
      setInvStatus("Greška pri popisu. Pokušaj ponovo.");
    } finally {
      setInvLoading(false);
    }
  }
  useEffect(() => {
    if (!isInvOpen) return;
    if (!invDate) return;

    setKesaLoading(true);
    getKesaItemsForDate(invDate)
      .then((items) => {
        setKesaItems(items);

        // init input state
        const init = {};
        items.forEach((x) => (init[x.idPiva] = ""));
        setKesaPos(init);
      })
      .catch((e) => {
        console.error(e);
        setInvStatus("Ne mogu da učitam KESA piva za izabrani datum.");
        setKesaItems([]);
        setKesaPos({});
      })
      .finally(() => setKesaLoading(false));
  }, [isInvOpen, invDate]);

  return (
    <div className="pt-20 px-4 relative">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <h1 className="text-xl font-semibold text-white">
          KREIRAJ DNEVNI NALOG
        </h1>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <ActionButton
            icon={<Droplets size={18} className="text-green-300" />}
            label="Pranje"
            onClick={() => setIsCleaningOpen(true)}
            disabled={!idNaloga}
            title={!idNaloga ? "Prvo izaberi datum na kalendaru" : undefined}
          />
          <ActionButton
            icon={<Plus size={18} className="text-green-300" />}
            label="Dodaj pivo"
            onClick={() => setIsAddBeerModalOpen(true)}
          />
          <ActionButton
            icon={<Settings2 size={18} className="text-yellow-300" />}
            label="Upravljaj artiklima"
            onClick={() => setIsManageBeersModalOpen(true)}
          />
          <ActionButton
            icon={<ClipboardCheck size={18} className="text-blue-300" />}
            label="Popis"
            onClick={openInventoryModal}
          />
        </div>

        {/* {cleaningDisabled && idNaloga ? (
          <div className="text-xs text-white/60">
            Pranje može samo na otvorenom nalogu koji nije proračunat.
          </div>
        ) : null} */}
      </div>

      <div className="pt-20 px-4">
        <div className="mt-4">
          <Calendar
            value={datum}
            onChange={handleCalendarChange}
            calendarPatch={calendarPatch}
            creating={creating}
            onCreatingFinished={() => setCreating(null)}
          />

          {statusMessageForNalog && (
            <div className="fixed inset-0 z-50 flex items-center justify-center">
              <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
              <div className="relative z-10 rounded-xl bg-[#20242B] px-6 py-4 shadow-2xl text-center max-w-sm w-[90%]">
                <div className="text-white text-md">
                  {statusMessageForNalog}
                </div>
              </div>
            </div>
          )}
        </div>

        <SaveDailyReportStates
          idNaloga={idNaloga}
          datum={datum}
          onDelete={handleDeleteNalog}
          refreshKey={refreshKey}
          onSaved={() => setRefreshKey((k) => k + 1)}
          onBusyStart={begin}
          onBusyEnd={end}
        />
      </div>

      <div className="mt-6 min-h-45">
        <DailyReportPreview
          datum={datum}
          idNaloga={idNaloga}
          refreshKey={refreshKey}
          onBusyStart={begin}
          onBusyEnd={end}
          onCalculatedChange={setIsReportCalculated}
        />
      </div>

      {/*ONCLICK SE POJAVI */}

      {isInvOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className={modalBackdrop} onClick={() => setIsInvOpen(false)} />

          <div className={`${modalPanel} max-w-lg`}>
            <ModalHeader
              icon={<ClipboardCheck size={20} />}
              title="Izvrši popis"
              subtitle="Resetuje stanje od izabranog datuma"
              onClose={() => setIsInvOpen(false)}
            />

            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelCls}>Datum</label>
                  <input
                    type="date"
                    value={invDate}
                    onChange={(e) => setInvDate(e.target.value)}
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className={labelCls}>Napomena</label>
                  <input
                    type="text"
                    value={invNote}
                    onChange={(e) => setInvNote(e.target.value)}
                    placeholder="Opcionalno…"
                    className={inputCls}
                  />
                </div>
              </div>
              {kesaItems.length > 0 && (
                <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">BROJAČ</span>
                    <span className="rounded-full bg-[#FACC15]/15 px-2 py-0.5 text-[11px] font-semibold text-[#FACC15]">
                      obavezno
                    </span>
                  </div>

                  {kesaLoading ? (
                    <div className="text-white/60 text-sm">Učitavam…</div>
                  ) : (
                    <div className="space-y-2">
                      {kesaItems.map((x) => (
                        <div
                          key={x.idPiva}
                          className="flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0 truncate text-sm text-white/80">
                            {x.nazivPiva}
                          </div>

                          <input
                            type="number"
                            placeholder="POS"
                            value={kesaPos[x.idPiva] ?? ""}
                            onWheel={(e) => e.currentTarget.blur()}
                            onChange={(e) =>
                              handleKesaChange(x.idPiva, e.target.value)
                            }
                            className="h-11 w-36 shrink-0 rounded-xl border border-white/10 bg-white/5 px-3 text-right text-white tabular-nums outline-none transition placeholder:text-white/35 focus:border-[#FACC15]/60 focus:ring-2 focus:ring-[#FACC15]/25"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {invStatus && (
                <div
                  className={[
                    "rounded-xl px-3 py-2 text-sm border",
                    invStatus.includes("✅")
                      ? "bg-green-500/10 text-green-300 border-green-500/20"
                      : "bg-red-500/10 text-red-300 border-red-500/20",
                  ].join(" ")}
                >
                  {invStatus}
                </div>
              )}

              <button
                type="button"
                onClick={submitInventoryReset}
                disabled={invLoading}
                className={`w-full ${btn("primary", "lg")}`}
              >
                <ClipboardCheck size={18} />
                {invLoading ? "Izvršavam…" : "Izvrši popis"}
              </button>
            </div>
          </div>
        </div>
      )}
      {showInvSuccess && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          {/* BACKDROP */}
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setShowInvSuccess(false)}
          />

          {/* POPUP */}
          <div className="relative z-10 max-w-sm w-[90%] rounded-2xl border border-white/10 bg-[#20242B] px-6 py-6 shadow-2xl text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-green-500/15">
              <CheckCircle2 size={26} className="text-green-400" />
            </div>
            <div className="text-white text-lg font-semibold mb-1">
              Popis uspešno izvršen
            </div>

            <div className="text-white/60 text-sm mb-5">
              Inventar je uspešno resetovan za izabrani datum.
            </div>

            <button
              type="button"
              onClick={() => setShowInvSuccess(false)}
              className={`min-w-24 ${btn("primary")}`}
            >
              OK
            </button>
          </div>
        </div>
      )}
      {/* Pranje: CleaningSnapshotsModal je sam ceo prozor (ranije je bio umotan u jos jedan) */}
      <CleaningSnapshotsModal
        open={isCleaningOpen}
        onClose={() => setIsCleaningOpen(false)}
        idNaloga={idNaloga}
        datum={
          typeof datum === "string"
            ? datum
            : (datum?.toISOString?.().slice(0, 10) ?? "")
        }
        isReportCalculated={isReportCalculated}
        onSaved={() => setRefreshKey((k) => k + 1)}
      />
      {isAddBeerModalOpen && (
        <AddBeerModal
          isOpen={isAddBeerModalOpen}
          onClose={() => setIsAddBeerModalOpen(false)}
          onBeerCreated={(beer) => {
            console.log("Dodato pivo:", beer);
          }}
        />
      )}

      {isManageBeersModalOpen && (
        <ManageBeersModal
          isOpen={isManageBeersModalOpen}
          onClose={() => setIsManageBeersModalOpen(false)}
          onSaved={() => setRefreshKey((k) => k + 1)}
        />
      )}
    </div>
  );
}

export default DailyReports;
