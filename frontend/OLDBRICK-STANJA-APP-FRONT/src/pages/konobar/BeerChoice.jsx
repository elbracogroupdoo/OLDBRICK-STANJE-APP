import { CircleCheck, CircleHelp } from "lucide-react";
import { btn } from "../../components/ui/buttons";

// Rezultat prepoznavanja piva sa papirica (task 032).
// Siguran pogodak je odmah izabran (moze da se promeni); inace konobar bira izmedju
// najslicnijih ili sa celog spiska aktivnih piva.
function BeerChoice({ match, beers, chosen, onChoose }) {
  if (chosen) {
    const auto = match.best && match.best.id === chosen.id;
    return (
      <div className="mt-3 flex items-center gap-3 rounded-xl border border-emerald-400/40 bg-emerald-400/10 p-3">
        <CircleCheck size={22} className="shrink-0 text-emerald-300" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-base font-semibold text-white">{chosen.nazivPiva}</div>
          <div className="text-xs text-white/60">{auto ? "Prepoznato sa papirića" : "Izabrano ručno"}</div>
        </div>
        <button type="button" className={btn("secondary", "sm")} onClick={() => onChoose(null)}>
          Promeni
        </button>
      </div>
    );
  }

  const top = match.candidates.filter((c) => c.score > 0);
  return (
    <div className="mt-3 rounded-xl border border-amber-400/50 bg-amber-400/10 p-3">
      <div className="flex items-start gap-2 text-sm text-amber-200">
        <CircleHelp size={18} className="mt-0.5 shrink-0" />
        <span>{top.length ? "Nisam siguran koje je pivo. Izaberite:" : "Naziv nije prepoznat. Izaberite pivo:"}</span>
      </div>
      {top.length ? (
        <div className="mt-3 grid gap-2">
          {top.map(({ beer, score }) => (
            <button
              key={beer.id}
              type="button"
              className={btn("secondary", "lg") + " w-full justify-between"}
              onClick={() => onChoose(beer)}
            >
              <span className="truncate">{beer.nazivPiva}</span>
              <span className="text-xs text-white/50">{Math.round(score * 100)}%</span>
            </button>
          ))}
        </div>
      ) : null}
      <label className="mt-3 block text-xs text-white/60">
        Drugo pivo
        <select
          className="mt-1 w-full rounded-lg border border-white/15 bg-[#1F2329] px-3 py-2.5 text-sm text-white"
          value=""
          onChange={(e) => {
            const beer = beers.find((b) => String(b.id) === e.target.value);
            if (beer) onChoose(beer);
          }}
        >
          <option value="" disabled>
            Izaberite sa spiska…
          </option>
          {beers.map((b) => (
            <option key={b.id} value={b.id}>
              {b.nazivPiva}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

export default BeerChoice;
