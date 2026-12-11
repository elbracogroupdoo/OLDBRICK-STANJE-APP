import { X } from "lucide-react";
import { closeBtn } from "./buttons";

// Zajednicki izgled modala (task 025).
export const modalBackdrop = "absolute inset-0 bg-black/50 backdrop-blur-sm";

export const modalPanel =
  "relative z-10 w-[92%] rounded-2xl border border-white/10 bg-[#20242B] p-5 shadow-2xl sm:p-6";

export const inputCls =
  "h-12 w-full rounded-xl border border-white/10 bg-white/5 px-4 text-base text-white placeholder:text-white/40 outline-none transition focus:border-[#FACC15]/60 focus:ring-2 focus:ring-[#FACC15]/25";

export const labelCls = "mb-1.5 block text-sm font-medium text-white/70";

// Zaglavlje: ikonica u zutom kvadraticu, naslov, opcioni podnaslov i X.
// icon je vec napravljen element, npr. icon={<Droplets size={20} />}
export function ModalHeader({ icon, title, subtitle, onClose }) {
  return (
    <div className="mb-5 flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        {icon ? (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FACC15]/15 text-[#FACC15]">
            {icon}
          </div>
        ) : null}
        <div className="min-w-0 text-left">
          <h2 className="truncate text-lg font-semibold text-white">{title}</h2>
          {subtitle ? (
            <div className="text-xs text-white/50">{subtitle}</div>
          ) : null}
        </div>
      </div>
      <button
        type="button"
        onClick={onClose}
        className={closeBtn}
        aria-label="Zatvori"
      >
        <X size={20} />
      </button>
    </div>
  );
}
