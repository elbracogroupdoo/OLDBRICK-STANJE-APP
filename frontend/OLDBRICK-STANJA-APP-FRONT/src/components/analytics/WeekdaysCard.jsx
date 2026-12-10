import { fmt } from "./periodUtils";

// Prosecna potrosnja piva po danu u nedelji (task 020). Sumnjivi dani su van proseka (backend).
function WeekdaysCard({ weekdays }) {
  if (!weekdays?.days?.some((d) => d.dana > 0)) return null;

  const max = Math.max(...weekdays.days.map((d) => d.prosekVaga ?? 0), 0);
  const top = weekdays.days.reduce((best, d) => ((d.prosekVaga ?? -1) > (best?.prosekVaga ?? -1) ? d : best), null);

  return (
    <section aria-label="Dani u nedelji" className="rounded-2xl bg-[#2A2F36] p-4 ring-1 ring-white/10">
      <h2 className="text-base font-semibold text-white">Dani u nedelji</h2>
      <p className="mt-1 text-xs text-white/50">Prosečna potrošnja piva po danu (vaga).</p>

      <ul className="mt-4 space-y-2.5">
        {weekdays.days.map((d) => {
          const width = max > 0 && d.prosekVaga ? Math.max(0, (d.prosekVaga / max) * 100) : 0;
          const isTop = d.dan === top?.dan;
          return (
            <li key={d.dan} className="flex items-center gap-3">
              <span className={`w-9 shrink-0 text-xs ${isTop ? "font-semibold text-white" : "text-white/70"}`}>
                {d.naziv.slice(0, 3)}
              </span>
              <div className="h-2 flex-1 rounded-full bg-white/5">
                <div className="h-2 rounded-full bg-[#FACC15]" style={{ width: `${width}%` }} />
              </div>
              <span
                className={`w-20 shrink-0 text-right text-xs tabular-nums ${
                  isTop ? "font-bold text-white" : "text-white/80"
                }`}
              >
                {d.prosekVaga === null ? "–" : `${fmt(d.prosekVaga, 1)} L`}
              </span>
              <span className="w-10 shrink-0 text-right text-[11px] tabular-nums text-white/40">
                {d.dana}×
              </span>
            </li>
          );
        })}
      </ul>

      <p className="mt-4 text-[11px] text-white/40">
        Broj desno = koliko dana je u proseku.
        {weekdays.iskljuceno > 0 &&
          ` Isključeno ${weekdays.iskljuceno} ${weekdays.iskljuceno === 1 ? "sumnjiv dan" : "sumnjivih dana"} (vidi „Sumnjivi dani“ dole).`}
      </p>
    </section>
  );
}

export default WeekdaysCard;
