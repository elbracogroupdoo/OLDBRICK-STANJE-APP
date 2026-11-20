import { useMemo, useState } from "react";
import { upsertCleaningSnapshotsBatch } from "../api/helpers";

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
      <div className="text-sm font-semibold text-white">Pranje točilica</div>

      <div className="space-y-3">
        {beers.map((b) => {
          const n = Math.max(b.brojTocilica ?? 1, 1);
          const taps = Array.from({ length: n }, (_, i) => i + 1);

          return (
            <div
              key={b.idPiva}
              className="rounded-lg border border-white/10 p-3"
            >
              <div className="mb-2 text-slate-200 font-medium">{b.naziv}</div>

              <div className="space-y-2">
                {taps.map((t) => (
                  <div
                    key={t}
                    className="flex items-center justify-between gap-3"
                  >
                    <div className="text-sm text-slate-400">
                      {n > 1 ? `Točilica ${t}` : "Brojač"}
                    </div>

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="w-28 rounded-md bg-slate-900 px-3 py-2 text-slate-100 outline-none ring-1 ring-slate-700"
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

      {error ? <div className="text-sm text-red-400">{error}</div> : null}

      <button
        type="button"
        onClick={handleSubmit}
        disabled={!canSubmit || loading || isReportCalculated}
        className="rounded-lg bg-yellow-400 px-4 py-2 font-semibold text-black disabled:opacity-50"
      >
        {loading ? "Čuvam..." : "Sačuvaj pranje"}
      </button>

      {isReportCalculated && (
        <div className="mt-2 text-xs text-red-600">
          Izmene su dozvoljene samo za nalog koji nije sačuvan!
        </div>
      )}
    </div>
  );
}
export default CleaningSnapshotsForm;
