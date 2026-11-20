import { useEffect, useState } from "react";
import {
  getAllArticles,
  updateBeerActiveStates,
  updateBeerBrojTocilica,
  deleteBeer,
} from "../api/helpers";

const MAX_TOCILICA = 8;

function serverMessage(err, fallback) {
  const data = err?.response?.data;
  return typeof data === "string" && data.trim() ? data : fallback;
}

export default function ManageBeersModal({ isOpen, onClose, onSaved }) {
  const [beers, setBeers] = useState([]);
  const [initialTaps, setInitialTaps] = useState({}); // { [id]: brojTocilica }
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [deleteError, setDeleteError] = useState(null); // { id, message }

  useEffect(() => {
    if (!isOpen) return;

    setLoading(true);
    setError("");

    getAllArticles()
      .then((res) => {
        setBeers(res);
        setInitialTaps(
          Object.fromEntries(res.map((b) => [b.id, b.brojTocilica ?? 1])),
        );
      })
      .catch((err) => {
        console.error(err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [isOpen]);

  function handleToggleBeer(id) {
    setBeers((prev) =>
      prev.map((beer) =>
        beer.id === id ? { ...beer, isActive: !beer.isActive } : beer,
      ),
    );
  }

  function handleChangeTaps(id, delta) {
    setBeers((prev) =>
      prev.map((beer) => {
        if (beer.id !== id) return beer;
        const next = Math.min(
          MAX_TOCILICA,
          Math.max(1, (beer.brojTocilica ?? 1) + delta),
        );
        return { ...beer, brojTocilica: next };
      }),
    );
  }

  async function handleDelete(beer) {
    const ok = window.confirm(
      `Obrisati pivo "${beer.nazivPiva}"? Ovo se ne može poništiti.`,
    );
    if (!ok) return;

    try {
      setDeletingId(beer.id);
      setError("");
      setDeleteError(null);

      await deleteBeer(beer.id);

      setBeers((prev) => prev.filter((b) => b.id !== beer.id));
      onSaved?.();
    } catch (err) {
      console.error(err);
      setDeleteError({
        id: beer.id,
        message: serverMessage(err, "Greška pri brisanju piva."),
      });
    } finally {
      setDeletingId(null);
    }
  }

  async function handleSave() {
    try {
      setSaving(true);
      setError("");

      // 1) broj tocilica (samo za ona piva gde je menjan)
      const changedTaps = beers.filter(
        (b) =>
          initialTaps[b.id] !== undefined &&
          initialTaps[b.id] !== (b.brojTocilica ?? 1),
      );

      for (const b of changedTaps) {
        await updateBeerBrojTocilica(b.id, b.brojTocilica ?? 1);
      }

      // 2) aktivno / neaktivno
      const payload = {
        beers: beers.map((beer) => ({
          id: beer.id,
          isActive: beer.isActive,
        })),
      };

      await updateBeerActiveStates(payload);

      if (onSaved) {
        onSaved();
      }

      setSuccess(true);
      onClose();
    } catch (err) {
      console.error(err);
      setError(serverMessage(err, "Greška pri čuvanju izmena."));
    } finally {
      setSaving(false);
    }
  }

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* BACKDROP */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* MODAL */}
      <div className="relative z-10 w-full max-w-lg max-h-[80vh] overflow-y-auto rounded-xl bg-[#1f2937] p-6 shadow-2xl">
        {/* HEADER */}
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-white">
            Upravljanje pivima
          </h2>

          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white text-xl"
          >
            ✕
          </button>
        </div>

        {/* CONTENT */}
        {loading ? (
          <div className="text-white/60 text-sm">Učitavam piva…</div>
        ) : (
          <div className="space-y-3">
            {beers.map((beer) => {
              const isKesa = (beer.tipMerenja || "").toLowerCase() === "kesa";
              const taps = beer.brojTocilica ?? 1;
              const tapsIncreased = taps > (initialTaps[beer.id] ?? 1);

              return (
                <div
                  key={beer.id}
                  className="rounded-lg border border-white/10 px-4 py-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {/* LEVA STRANA */}
                    <div className="flex flex-col items-start">
                      <div className="text-white font-medium">
                        {beer.nazivPiva}
                      </div>
                      <div className="text-sm text-white/50">
                        {isKesa
                          ? "BROJAČ"
                          : (beer.tipMerenja || "").toLowerCase() === "bure"
                            ? "VAGA"
                            : (beer.tipMerenja || "").toLowerCase() === "kafa"
                              ? "KAFA"
                              : beer.tipMerenja}
                      </div>
                    </div>

                    {/* DESNA STRANA */}
                    <div className="flex items-center gap-4">
                      {isKesa && (
                        <div className="flex items-center gap-2 text-sm text-white/80">
                          <span className="text-white/50">Točilice</span>
                          <button
                            type="button"
                            onClick={() => handleChangeTaps(beer.id, -1)}
                            disabled={taps <= 1 || saving}
                            className="h-7 w-7 rounded border border-white/20 text-white hover:bg-white/10 disabled:opacity-40"
                          >
                            −
                          </button>
                          <span className="w-4 text-center font-semibold">
                            {taps}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleChangeTaps(beer.id, 1)}
                            disabled={taps >= MAX_TOCILICA || saving}
                            className="h-7 w-7 rounded border border-white/20 text-white hover:bg-white/10 disabled:opacity-40"
                          >
                            +
                          </button>
                        </div>
                      )}

                      <label className="flex items-center gap-2 text-sm text-white/80">
                        <input
                          type="checkbox"
                          checked={beer.isActive}
                          onChange={() => handleToggleBeer(beer.id)}
                          className="h-4 w-4 accent-yellow-400"
                        />
                        Aktivno
                      </label>

                      <button
                        type="button"
                        onClick={() => handleDelete(beer)}
                        disabled={saving || deletingId === beer.id}
                        className="rounded border border-red-500/40 px-2 py-1 text-xs text-red-400 transition hover:bg-red-500/10 disabled:opacity-50"
                      >
                        {deletingId === beer.id ? "Brišem…" : "Obriši"}
                      </button>
                    </div>
                  </div>

                  {tapsIncreased && (
                    <div className="mt-2 text-xs text-yellow-300/80">
                      Za novu točilicu unesi početni brojač kroz "Pranje
                      točilica", inače se za nju računa potrošnja 0.
                    </div>
                  )}
                  {deleteError?.id === beer.id && (
                    <div className="mt-2 rounded border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                      {deleteError.message}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {error ? (
          <div className="mt-4 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {error}
          </div>
        ) : null}

        <div className="mt-5 flex justify-end gap-3">
          <button
            onClick={onClose}
            disabled={saving}
            className="rounded-lg border border-white/10 px-4 py-2 text-sm font-medium text-white/80 transition hover:bg-white/10 disabled:opacity-50"
          >
            Otkaži
          </button>

          <button
            onClick={handleSave}
            disabled={saving}
            className="rounded-lg bg-[#FACC15] px-4 py-2 text-sm font-semibold text-black transition hover:bg-[#fde047] disabled:opacity-50"
          >
            {saving ? "Čuvanje..." : "Sačuvaj"}
          </button>
        </div>
        {success && (
          <div className="fixed inset-0 z-50 flex items-center justify-center">
            <div className="absolute inset-0 bg-black/50" />
            <div className="relative z-10 rounded-xl bg-[#1f2937] px-6 py-4 text-white">
              Uspešno sačuvano ✅
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
