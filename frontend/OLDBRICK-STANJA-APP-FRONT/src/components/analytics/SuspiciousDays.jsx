import { useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronRight } from "lucide-react";
import { longDate, signed, valueColor } from "./periodUtils";

// Dani cije brojke verovatno nisu stvarna potrosnja (task 019). Pravila racuna backend,
// ista kao upozorenja pri unosu (013, 015, 016, 017). Lista je zatvorena dok se ne klikne.
const LABELS = {
  pranje: "Pranje",
  "brojac-pao": "Brojač",
  "bez-promene": "Bez unosa",
  popis: "Popis",
  odstupanje: "Odstupanje",
};

function SuspiciousDays({ days, onOpenDay }) {
  const [open, setOpen] = useState(false);

  if (!days) return null;

  if (days.length === 0) {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-white/5 px-4 py-3 text-sm text-white/60 ring-1 ring-white/10">
        <CheckCircle2 size={16} className="text-green-400" />
        Nema sumnjivih dana u ovom periodu.
      </div>
    );
  }

  return (
    <section aria-label="Sumnjivi dani" className="rounded-2xl bg-[#2A2F36] ring-1 ring-white/10">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 rounded-2xl p-4 text-left transition hover:bg-white/5"
      >
        <AlertTriangle size={18} className="shrink-0 text-[#FACC15]" />
        <span className="text-base font-semibold text-white">Sumnjivi dani</span>
        <span className="rounded-full bg-yellow-400/15 px-2 py-0.5 text-xs font-medium text-yellow-300">
          {days.length}
        </span>
        <ChevronDown
          size={18}
          className={`ml-auto shrink-0 text-white/50 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="px-4 pb-4">
          <p className="text-xs text-white/50">
            Dani gde brojke verovatno nisu stvarna potrošnja, nego greška pri unosu. Oni kvare zbir i prosek perioda.
          </p>

          <ul className="mt-3 space-y-2">
            {days.map((d) => (
              <li key={`${d.idNaloga}-${d.vrsta}`}>
                <button
                  type="button"
                  onClick={() => onOpenDay?.(d.datum)}
                  className="flex w-full items-start gap-3 rounded-xl bg-white/5 px-3 py-2.5 text-left ring-1 ring-white/10 transition hover:bg-white/10"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-sm font-medium text-white">{longDate(d.datum)}</span>
                      <span className="rounded-md bg-yellow-400/10 px-1.5 py-0.5 text-[11px] text-yellow-300 ring-1 ring-yellow-400/20">
                        {LABELS[d.vrsta] ?? d.vrsta}
                      </span>
                      <span className={`text-xs tabular-nums ${valueColor(d.odstupanje)}`}>
                        {signed(d.odstupanje)} L
                      </span>
                    </div>
                    <p className="mt-1 text-[13px] font-medium text-white/85">{d.naslov}</p>
                    <p className="mt-0.5 text-xs leading-snug text-white/60">{d.opis}</p>
                    {d.vrsta === "popis" && d.piva?.length > 0 && (
                      <p className="mt-0.5 text-xs text-white/45">{d.piva.join(", ")}</p>
                    )}
                  </div>
                  {onOpenDay && <ChevronRight size={16} className="mt-1 shrink-0 text-white/30" />}
                </button>
              </li>
            ))}
          </ul>

          {onOpenDay && <p className="mt-3 text-[11px] text-white/40">Klik na dan otvara prikaz tog dana.</p>}
        </div>
      )}
    </section>
  );
}

export default SuspiciousDays;
