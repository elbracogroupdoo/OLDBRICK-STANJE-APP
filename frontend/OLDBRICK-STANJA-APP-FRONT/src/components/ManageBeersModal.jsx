import { useEffect, useState } from "react";
import {
  getAllArticles,
  updateBeerActiveStates,
  updateBeerBrojTocilica,
  deleteBeer,
} from "../api/helpers";
import { btn } from "./ui/buttons";
import { ModalHeader, modalBackdrop, modalPanel } from "./ui/modal";
import ConfirmModal from "./ui/ConfirmModal";
import { Minus, Plus, Save, Trash2, Settings2, CheckCircle2 } from "lucide-react";

const MAX_TOCILICA = 8;

const stepBtn =
  "flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white transition hover:bg-white/10 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40";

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
  const [beerToDelete, setBeerToDelete] = useState(null); // pivo u prozoru za potvrdu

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

  function handleDelete(beer) {
    setDeleteError(null);
    setBeerToDelete(beer);
  }

  async function handleConfirmDelete() {
    const beer = beerToDelete;
    if (!beer) return;

    try {
      setDeletingId(beer.id);
      setError("");
      setDeleteError(null);

      await deleteBeer(beer.id);

      setBeers((prev) => prev.filter((b) => b.id !== beer.id));
      setBeerToDelete(null);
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
      <div className={modalBackdrop} onClick={onClose} />

      {/* MODAL */}
      <div className={`${modalPanel} max-h-[85dvh] max-w-lg overflow-y-auto`}>
        {/* HEADER */}
        <ModalHeader
          icon={<Settings2 size={20} />}
          title="Upravljanje pivima"
          subtitle="Aktivna piva, broj točilica i brisanje"
          onClose={onClose}
        />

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
                  className={`rounded-xl border border-white/10 px-4 py-3 transition ${
                    beer.isActive ? "bg-white/5" : "opacity-60"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {/* LEVA STRANA */}
                    <div className="flex flex-col items-start">
                      <div className="text-white font-medium">
                        {beer.nazivPiva}
                      </div>
                      <div className="mt-0.5 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white/60">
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
                            className={stepBtn}
                            aria-label="Manje točilica"
                          >
                            <Minus size={14} />
                          </button>
                          <span className="w-4 text-center font-semibold">
                            {taps}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleChangeTaps(beer.id, 1)}
                            disabled={taps >= MAX_TOCILICA || saving}
                            className={stepBtn}
                            aria-label="Više točilica"
                          >
                            <Plus size={14} />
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
                        className={btn("danger", "sm")}
                      >
                        <Trash2 size={14} />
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
                </div>
              );
            })}
          </div>
        )}
        {error ? (
          <div className="mt-4 rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {error}
          </div>
        ) : null}

        <div className="mt-5 flex justify-end gap-3">
          <button
            onClick={onClose}
            disabled={saving}
            className={btn("secondary")}
          >
            Otkaži
          </button>

          <button
            onClick={handleSave}
            disabled={saving}
            className={btn("primary")}
          >
            <Save size={18} />
            {saving ? "Čuvanje..." : "Sačuvaj"}
          </button>
        </div>
        {success && (
          <div className="fixed inset-0 z-50 flex items-center justify-center">
            <div className="absolute inset-0 bg-black/50" />
            <div className="relative z-10 flex items-center gap-2 rounded-2xl border border-white/10 bg-[#20242B] px-6 py-4 font-medium text-white shadow-2xl">
              <CheckCircle2 size={20} className="text-green-400" />
              Uspešno sačuvano
            </div>
          </div>
        )}
      </div>

      <ConfirmModal
        open={!!beerToDelete}
        title="Obrisati pivo?"
        message={
          <>
            Pivo{" "}
            <span className="font-semibold">{beerToDelete?.nazivPiva}</span>{" "}
            biće obrisano.
          </>
        }
        details="Može se obrisati samo pivo bez istorije (nalozi, popisi, dopune); takvo pivo se umesto toga deaktivira. Ovo se ne može poništiti."
        confirmLabel="Obriši pivo"
        busy={!!beerToDelete && deletingId === beerToDelete.id}
        error={
          beerToDelete && deleteError?.id === beerToDelete.id
            ? deleteError.message
            : ""
        }
        onConfirm={handleConfirmDelete}
        onCancel={() => setBeerToDelete(null)}
      />
    </div>
  );
}
