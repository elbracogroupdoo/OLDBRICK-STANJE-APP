import { ClipboardCheck } from "lucide-react";
import { fmt, longDate, signed, valueColor } from "./periodUtils";

function InventoryDifferences({ differences, popisDatum }) {
  if (!differences?.length) return null;

  return (
    <section aria-label="Razlika na popisu" className="rounded-2xl bg-[#2A2F36] p-4 ring-1 ring-white/10">
      <h2 className="flex items-center gap-2 text-base font-semibold text-white">
        <ClipboardCheck size={18} className="text-[#FACC15]" />
        Šta je popis ispravio
      </h2>
      <p className="mt-1 text-xs text-white/50">
        Popis {longDate(popisDatum)}: stvarno stanje naspram stanja u programu na kraju tog dana.
      </p>

      <div className="mt-3 overflow-hidden rounded-xl ring-1 ring-white/10">
        <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-3 bg-white/5 px-3 py-2 text-[11px] text-white/50">
          <span>Pivo</span>
          <span className="w-14 text-right">Program</span>
          <span className="w-14 text-right">Popis</span>
          <span className="w-14 text-right">Razlika</span>
        </div>

        <ul className="divide-y divide-white/5">
          {differences.map((d) => (
            <li
              key={d.idPiva}
              className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-x-3 px-3 py-2 text-sm"
            >
              <span className="min-w-0 break-words leading-tight text-white">
                {d.nazivPiva}
                {d.jedinica === "g" && <span className="ml-1 text-[11px] text-white/40">(g)</span>}
              </span>
              <span className="w-14 text-right text-[13px] tabular-nums text-white/70">
                {fmt(d.stanjeUProgramu, d.jedinica === "g" ? 0 : 2)}
              </span>
              <span className="w-14 text-right text-[13px] tabular-nums text-white/70">
                {fmt(d.posSnapshot, d.jedinica === "g" ? 0 : 2)}
              </span>
              <span className={`w-14 text-right text-[13px] font-medium tabular-nums ${valueColor(d.razlika)}`}>
                {signed(d.razlika, d.jedinica === "g" ? 0 : 2)}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <p className="mt-3 text-[11px] text-white/40">
        Razlika = popis − program. Pozitivno: u programu je bilo manje nego što je stvarno prebrojano.
      </p>
    </section>
  );
}

export default InventoryDifferences;
