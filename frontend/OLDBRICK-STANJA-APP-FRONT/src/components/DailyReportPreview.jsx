import { useEffect, useState } from "react";
import ClipLoader from "react-spinners/ClipLoader";
import {
  getReportStatesById,
  getTotalPotrosnjaVagaAndPos,
  getTotalsSinceLastInventoryReset,
  getBeerShortageTotalsForNalog,
} from "../api/helpers";
import ReportDetails from "./ReportDetails";
import { btn, closeBtn } from "./ui/buttons";
import { ListChecks, X } from "lucide-react";

// "2026-12-10" -> "sreda, 10.12.2026."
function formatHeaderDate(iso) {
  if (!iso || typeof iso !== "string") return "";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return "";
  const weekday = new Date(y, m - 1, d).toLocaleDateString("sr-Latn-RS", {
    weekday: "long",
  });
  return `${weekday}, ${String(d).padStart(2, "0")}.${String(m).padStart(2, "0")}.${y}.`;
}

function DailyReportPreview({
  datum,
  idNaloga,
  refreshKey,
  onCalculatedChange,
}) {
  const [data, setData] = useState(null);
  const [showDetails, setShowDetails] = useState(false);
  const [totals, setTotals] = useState(null);
  const [sinceLastInventory, setSinceLastInventory] = useState(null);
  const [shortagePerBeer, setShortagePerBeer] = useState([]);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const calculated = (data?.items?.length ?? 0) > 0;

  useEffect(() => {
    onCalculatedChange?.(!!calculated);
  }, [calculated, onCalculatedChange]);

  // reset kad se promeni nalog
  useEffect(() => {
    if (!idNaloga) return;

    setData(null);
    setShowDetails(false);
  }, [idNaloga]);

  // 1) BRZO: samo stanja (Manjak vaga / OTPIS)
  useEffect(() => {
    if (!idNaloga) return;

    let cancelled = false;
    setTotals(null);
    setSinceLastInventory(null);
    setShortagePerBeer([]);

    getReportStatesById(idNaloga)
      .then((states) => {
        if (!cancelled) setData(states);
      })
      .catch((err) => {
        if (!cancelled) console.log("FETCH ERROR:", err);
      });

    return () => {
      cancelled = true;
    };
  }, [idNaloga, refreshKey]);

  // 2) SPORO: tek kad se klikne "Detaljno dnevno stanje artikala"
  useEffect(() => {
    if (!idNaloga || !showDetails) return;

    let cancelled = false;
    setDetailsLoading(true);

    Promise.all([
      getTotalPotrosnjaVagaAndPos(idNaloga),
      getTotalsSinceLastInventoryReset(idNaloga),
      getBeerShortageTotalsForNalog(idNaloga),
    ])
      .then(([totalsRes, inv, shortage]) => {
        if (cancelled) return;
        setTotals(totalsRes);
        setSinceLastInventory(inv);
        setShortagePerBeer(shortage || []);
      })
      .catch((err) => {
        if (!cancelled) console.log("DETAILS FETCH ERROR:", err);
      })
      .finally(() => {
        if (!cancelled) setDetailsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [idNaloga, refreshKey, showDetails]);

  if (!idNaloga) {
    return null;
  }

  return (
    <div className="mx-auto mt-6 w-full max-w-lg">
      <div className="mb-4 grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-center">
          <div className="text-[11px] font-medium uppercase tracking-wide text-white/50">
            Manjak vaga - potrošnja POS
          </div>
          <div
            className={`mt-1 text-2xl font-semibold tabular-nums ${
              !data
                ? "text-gray-500"
                : data.totalProsuto < 0
                  ? "text-red-400"
                  : "text-green-400"
            }`}
          >
            {!data ? (
              <ClipLoader size={16} color="#FACC15" />
            ) : (
              data.totalProsuto
            )}
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-center">
          <div className="text-[11px] font-medium uppercase tracking-wide text-white/50">
            Otpis
          </div>
          <div
            className={`mt-1 text-2xl font-semibold tabular-nums ${
              !data
                ? "text-gray-500"
                : data.prosutoKanta < 0
                  ? "text-green-400"
                  : "text-red-400"
            }`}
          >
            {!data ? (
              <ClipLoader size={16} color="#FACC15" />
            ) : data.prosutoKanta === 0 ? (
              data.prosutoKanta
            ) : (
              `-${data.prosutoKanta}`
            )}
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => {
          setDetailsLoading(true);
          setShowDetails(true);
        }}
        disabled={!data}
        className={`w-full ${btn("primary")}`}
      >
        <ListChecks size={18} />
        Detaljno dnevno stanje artikala
      </button>

      {showDetails && data && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          {/* BACKDROP */}
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setShowDetails(false)}
          />

          {/* MODAL WINDOW */}
          <div
            className="relative z-10 flex max-h-[90dvh] w-[94%] max-w-5xl flex-col
                    overflow-hidden rounded-2xl border border-white/10
                    bg-[#20242B] shadow-2xl"
          >
            {/* HEADER (ostaje vidljiv dok se skroluje) */}
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-6 sm:py-4">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FACC15]/15 text-[#FACC15]">
                  <ListChecks size={20} />
                </div>
                <div className="min-w-0 text-left">
                  <h2 className="truncate text-base font-semibold text-white sm:text-lg">
                    Detaljno dnevno stanje
                  </h2>
                  <div className="text-xs capitalize text-white/50">
                    {formatHeaderDate(datum)}
                    {idNaloga ? (
                      <span className="normal-case"> · Nalog #{idNaloga}</span>
                    ) : null}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowDetails(false)}
                className={closeBtn}
                aria-label="Zatvori"
              >
                <X size={20} />
              </button>
            </div>

            {/* CONTENT */}
            <div className="overflow-y-auto p-4 sm:p-6">
              <ReportDetails
                items={data.items}
                totals={totals}
                sinceLastInventory={sinceLastInventory}
                shortagePerBeer={shortagePerBeer}
                detailsLoading={detailsLoading}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default DailyReportPreview;
