import { useEffect, useState } from "react";
import ClipLoader from "react-spinners/ClipLoader";
import {
  getReportStatesById,
  getTotalPotrosnjaVagaAndPos,
  getTotalsSinceLastInventoryReset,
  getBeerShortageTotalsForNalog,
} from "../api/helpers";
import ReportDetails from "./ReportDetails";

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
    <div className="mt-6">
      <h3 className="text-center text-lg text-gray-300 mb-3">
        Manjak vaga - potrošnja POS:{" "}
        <span
          className={`font-semibold ${
            !data
              ? "text-gray-500"
              : data.totalProsuto < 0
                ? "text-red-400"
                : "text-green-400"
          }`}
        >
          {!data ? <ClipLoader size={16} color="#FACC15" /> : data.totalProsuto}
        </span>
      </h3>

      <h3 className="text-center text-lg text-gray-300 mb-3">
        OTPIS:{" "}
        <span
          className={`font-semibold ${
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
        </span>
      </h3>

      <button
        type="button"
        onClick={() => {
          setDetailsLoading(true);
          setShowDetails(true);
        }}
        disabled={!data}
        className="rounded-lg px-4 py-2 text-sm font-medium
             bg-yellow-400 text-black transition disabled:opacity-50 disabled:cursor-not-allowed"
      >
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
            className="relative z-10 w-full max-w-5xl max-h-[85vh]
                    overflow-y-auto rounded-xl
                    bg-[#1f2937] p-6 shadow-2xl"
          >
            {/* HEADER */}
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-white">
                Detaljno dnevno stanje
              </h2>

              <button
                onClick={() => setShowDetails(false)}
                className="text-gray-400 hover:text-white text-xl"
              >
                ✕
              </button>
            </div>

            {/* CONTENT */}
            <ReportDetails
              items={data.items}
              totals={totals}
              sinceLastInventory={sinceLastInventory}
              shortagePerBeer={shortagePerBeer}
              detailsLoading={detailsLoading}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default DailyReportPreview;
