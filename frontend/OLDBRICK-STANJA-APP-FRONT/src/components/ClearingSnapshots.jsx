import { useMemo, useState } from "react";
import { upsertCleaningSnapshotsBatch } from "../api/helpers";
import { btn } from "./ui/buttons";
import { Save } from "lucide-react";

function CleaningSnapshotsForm({
  idNaloga,
  datum,
  beers,
  onSaved,
  isReportCalculated,
}) {
  // beers: [{ idPiva, naziv, brojTocilica }]

  // kljuc je `${idPiva}:${tocilica}`, npr. "11:2"
  const [values, setValues] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const filledEntries = useMemo(
    () => Object.entries(values).filter(([, v]) => v !== "" && v !== undefined),
    [values],
  );

  const canSubmit = useMemo(() => {
    return (
      idNaloga &&
      datum &&
      !isReportCalculated &&
      filledEntries.length > 0 &&
      filledEntries.every(
        ([, v]) => typeof v === "number" && !Number.isNaN(v) && v >= 0,
      )
    );
  }, [idNaloga, datum, filledEntries, isReportCalculated]);

  function handleChange(idPiva, tocilica, raw) {
    const n = raw === "" ? "" : Number(raw);

    setValues((prev) => ({
      ...prev,
      [`${idPiva}:${tocilica}`]: n,
    }));
  }

  async function handleSubmit() {
    setError("");

    try {
      setLoading(true);

      const items = filledEntries.map(([key, brojacStart]) => {
        const [idPiva, tocilica] = key.split(":");
        return {
          idPiva: Number(idPiva),
          tocilica: Number(tocilica),
          brojacStart: Number(brojacStart),
        };
      });

      await upsertCleaningSnapshotsBatch({
        datum,
        idNaloga,
        items,
      });

      onSaved?.();
    } catch (e) {
      setError(e?.message || "Greška pri čuvanju cleaning-a.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      {isReportCalculated && (
        <div className="rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-sm text-red-300">
          Izmene su dozvoljene samo za nalog koji nije sačuvan!
        </div>
      )}

      <div className="space-y-3">
        {beers.map((b) => {
          const n = Math.max(b.brojTocilica ?? 1, 1);
          const taps = Array.from({ length: n }, (_, i) => i + 1);

          return (
            <div
              key={b.idPiva}
              className="rounded-xl border border-white/10 bg-white/5 p-3"
            >
              <div className="mb-2 font-semibold text-white">{b.naziv}</div>

              <div className="space-y-2">
                {taps.map((t) => (
                  <div
                    key={t}
                    className="flex items-center justify-between gap-3"
                  >
                    <div className="text-sm text-white/60">
                      {n > 1 ? `Točilica ${t}` : "Brojač"}
                    </div>

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="h-11 w-32 rounded-xl border border-white/10 bg-white/5 px-3 text-right text-white tabular-nums outline-none transition placeholder:text-white/35 focus:border-[#FACC15]/60 focus:ring-2 focus:ring-[#FACC15]/25"
                      value={values[`${b.idPiva}:${t}`] ?? ""}
                      onWheel={(e) => e.currentTarget.blur()}
                      onChange={(e) =>
                        handleChange(b.idPiva, t, e.target.value)
                      }
                      placeholder="Brojač"
                    />
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {error ? (
        <div className="rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-sm text-red-300">
          {error}
        </div>
      ) : null}

      <button
        type="button"
        onClick={handleSubmit}
        disabled={!canSubmit || loading || isReportCalculated}
        className={`w-full ${btn("primary", "lg")}`}
      >
        <Save size={18} />
        {loading ? "Čuvam..." : "Sačuvaj pranje"}
      </button>
    </div>
  );
}
export default CleaningSnapshotsForm;
