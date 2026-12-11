import { useState } from "react";
import { createBeer } from "../api/helpers";
import { btn } from "./ui/buttons";
import { ModalHeader, modalBackdrop, modalPanel, inputCls, labelCls } from "./ui/modal";
import { Plus, Beer, Gauge, Scale } from "lucide-react";

const TIPOVI = [
  { value: "Kesa", label: "BROJAČ", icon: Gauge },
  { value: "Bure", label: "VAGA", icon: Scale },
];

export default function AddBeerModal({ isOpen, onClose, onBeerCreated }) {
  const [nazivPiva, setNazivPiva] = useState("");
  const [tipMerenja, setTipMerenja] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen) return null;

  const handleSubmit = async () => {
    try {
      setError("");

      if (!nazivPiva.trim()) {
        setError("Naziv piva je obavezan.");
        return;
      }

      if (!tipMerenja.trim()) {
        setError("Tip merenja je obavezan.");
        return;
      }

      setLoading(true);

      const createdBeer = await createBeer({
        nazivPiva: nazivPiva.trim(),
        tipMerenja: tipMerenja.trim(),
      });

      setNazivPiva("");
      setTipMerenja("");

      if (onBeerCreated) {
        onBeerCreated(createdBeer);
      }

      onClose();
    } catch (err) {
      // Backend vraca tekst (npr. "Pivo vec postoji") ili objekat { message } / { title };
      // objekat se ne sme direktno prikazati u JSX-u (task 023)
      const data = err?.response?.data;
      const message =
        typeof data === "string" && data.trim() ? data : data?.message || data?.title;
      setError(message || "Greška prilikom dodavanja piva.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* BACKDROP */}
      <div className={modalBackdrop} onClick={onClose} />

      {/* MODAL */}
      <div className={`${modalPanel} max-w-md`}>
        <ModalHeader
          icon={<Beer size={20} />}
          title="Dodaj novo pivo"
          onClose={onClose}
        />

        <div className="space-y-4">
          <div>
            <label className={labelCls}>Naziv piva</label>
            <input
              type="text"
              value={nazivPiva}
              onChange={(e) => setNazivPiva(e.target.value)}
              placeholder="Unesi naziv piva"
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls}>Tip merenja</label>
            <div className="grid grid-cols-2 gap-2">
              {TIPOVI.map((t) => {
                const active = tipMerenja === t.value;
                return (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => setTipMerenja(t.value)}
                    aria-pressed={active}
                    className={`flex h-12 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition active:scale-[0.97] ${
                      active
                        ? "border-[#FACC15] bg-[#FACC15]/15 text-[#FACC15]"
                        : "border-white/10 bg-white/5 text-white/70 hover:bg-white/10"
                    }`}
                  >
                    <t.icon size={18} />
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          {error ? (
            <div className="rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-sm text-red-300">
              {error}
            </div>
          ) : null}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className={btn("secondary")}
            >
              Otkaži
            </button>

            <button
              onClick={handleSubmit}
              disabled={loading}
              className={btn("primary")}
            >
              <Plus size={18} />
              {loading ? "Dodavanje..." : "Dodaj pivo"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
