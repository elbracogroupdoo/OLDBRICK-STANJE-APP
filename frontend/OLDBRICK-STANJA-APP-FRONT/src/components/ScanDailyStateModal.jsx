import { useEffect } from "react";
import { ClipboardPen, ScanLine, X } from "lucide-react";
import { btn, closeBtn } from "./ui/buttons";
import ReadingsDayList from "./ReadingsDayList";
import { formatDayLabel } from "../utils/readingValue";

// "Unos dnevnog stanja (skener)" (task 038): za dan naloga sve sto su konobari skenirali, sa
// slikama. Admin moze da izmeni vrednost (PUT /api/readings/{id}).
// Task 042: "Prenesi u unos stanja" popuni formu rucnog unosa (onTransfer(rows)); upis ide kao i do sada.
// Iste velicine kao modal rucnog unosa. Zatvara se na X, ESC ili klik pored.
export default function ScanDailyStateModal({ datum, onClose, onTransfer, hasSavedState = false }) {
  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape" && !e.defaultPrevented) onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="scan-state-title"
        className="relative z-10 w-full max-w-5xl max-h-[85vh] overflow-y-auto rounded-xl bg-[#20242B] p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FACC15]/15 text-[#FACC15]">
              <ScanLine size={20} />
            </div>
            <div className="min-w-0 text-left">
              <h2 id="scan-state-title" className="truncate text-lg font-semibold text-white">
                Unos dnevnog stanja (skener)
              </h2>
              <div className="text-xs capitalize text-white/50">{formatDayLabel(datum)}</div>
            </div>
          </div>
          <button type="button" onClick={onClose} className={closeBtn} aria-label="Zatvori">
            <X size={20} />
          </button>
        </div>

        <ReadingsDayList
          date={datum}
          thumbnails
          editable
          header={
            <p className="text-left text-xs text-white/50">
              Vrednosti i slike koje su konobari poslali za ovaj nalog. „Izmeni“ ispravlja vrednost (vrednost konobara ostaje zapisana).
            </p>
          }
          footer={
            onTransfer
              ? ({ rows, sent, total }) => (
                  <div className="sticky -bottom-6 -mx-6 -mb-6 border-t border-white/10 bg-[#20242B] px-6 py-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-left text-xs text-white/50">
                        {sent === 0
                          ? "Još ništa nije poslato za ovaj dan."
                          : `Prenosi se ${sent} / ${total} vrednosti u formu ${hasSavedState ? "za izmenu" : "unosa"}. PROGRAM upisuješ ručno, pa „${hasSavedState ? "Sačuvaj izmene" : "Sačuvaj stanje"}“.`}
                      </p>
                      <button
                        type="button"
                        onClick={() => onTransfer(rows)}
                        disabled={sent === 0}
                        className={btn("primary", "lg") + " shrink-0"}
                      >
                        <ClipboardPen size={18} />
                        {hasSavedState ? "Prenesi u izmenu stanja" : "Prenesi u unos stanja"}
                      </button>
                    </div>
                  </div>
                )
              : null
          }
        />
      </div>
    </div>
  );
}
