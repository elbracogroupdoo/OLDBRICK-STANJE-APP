import { Coffee } from "lucide-react";
import { fmt, signed, valueColor } from "./periodUtils";

function KafaCard({ kafa }) {
  if (!kafa?.length) return null;

  return (
    <section aria-label="Kafa" className="rounded-2xl bg-[#2A2F36] p-4 ring-1 ring-white/10">
      <h2 className="flex items-center gap-2 text-base font-semibold text-white">
        <Coffee size={18} className="text-[#FACC15]" />
        Kafa
        <span className="text-xs font-normal text-white/40">gledamo odvojeno (g)</span>
      </h2>

      <div className="mt-4 space-y-4">
        {kafa.map((k) => (
          <div key={k.idPiva}>
            {kafa.length > 1 && <div className="mb-2 text-sm font-medium text-white">{k.nazivPiva}</div>}
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-white/5 p-3">
                <div className="text-[11px] text-white/50">Vaga</div>
                <div className="mt-1 text-lg font-semibold tabular-nums text-white">
                  {fmt(k.vagaPotrosnja, 0)}
                </div>
              </div>
              <div className="rounded-xl bg-white/5 p-3">
                <div className="text-[11px] text-white/50">POS (prodato)</div>
                <div className="mt-1 text-lg font-semibold tabular-nums text-white">
                  {fmt(k.posPotrosnja, 0)}
                </div>
              </div>
              <div className="rounded-xl bg-white/5 p-3">
                <div className="text-[11px] text-white/50">Razlika</div>
                <div className={`mt-1 text-lg font-semibold tabular-nums ${valueColor(k.odstupanje)}`}>
                  {signed(k.odstupanje, 0)}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <p className="mt-3 text-[11px] text-white/40">
        Razlika = POS − vaga. Kafa ne ulazi u litarske zbirove.
      </p>
    </section>
  );
}

export default KafaCard;
