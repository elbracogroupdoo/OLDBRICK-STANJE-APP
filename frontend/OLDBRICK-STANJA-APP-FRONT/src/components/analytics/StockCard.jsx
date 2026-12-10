import { Package } from "lucide-react";
import { fmt, longDate } from "./periodUtils";
import { STOCK_RED_DAYS, STOCK_YELLOW_DAYS, stockLevel as level } from "./stockUtils";

// Zaliha: "dovoljno za jos X dana" (task 020). Poseban tab u Analitici. Uvek trenutno stanje
// (poslednji nalog) i prosek poslednjih 30 dana, bez obzira na izabrani period.
// Sumnjivi dani su van proseka (backend).

const LEVEL_STYLE = {
  red: { text: "text-red-400", ring: "ring-red-500/30", bg: "bg-red-500/10" },
  yellow: { text: "text-yellow-400", ring: "ring-yellow-400/25", bg: "bg-yellow-400/5" },
  green: { text: "text-green-400", ring: "ring-white/10", bg: "bg-[#2A2F36]" },
  none: { text: "text-white/40", ring: "ring-white/10", bg: "bg-[#2A2F36]" },
};

function daysText(days) {
  if (days === null || days === undefined) return "–";
  if (days >= 60) return "60+ dana";
  return `~${fmt(days, days < 10 ? 1 : 0)} ${days < 2 ? "dan" : "dana"}`;
}

function StockCard({ stock }) {
  if (!stock) {
    return (
      <div className="rounded-xl bg-white/5 px-4 py-6 text-center text-sm text-white/70 ring-1 ring-white/10">
        Učitavam zalihu…
      </div>
    );
  }

  if (!stock.items?.length) {
    return (
      <div className="rounded-xl bg-white/5 px-4 py-6 text-center text-sm text-white/70 ring-1 ring-white/10">
        Nema podataka o zalihi.
      </div>
    );
  }

  return (
    <section aria-label="Zaliha" className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold text-white">
          <Package size={18} className="text-[#FACC15]" />
          Dovoljno za još
        </h2>
        <p className="text-xs text-white/50">
          Stanje {longDate(stock.datumStanja)} · prosek poslednjih 30 dana
          {stock.iskljuceno > 0 && ` (bez ${stock.iskljuceno} sumnjivih dana)`}
        </p>
      </div>

      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {stock.items.map((s) => {
          const st = LEVEL_STYLE[level(s.dovoljnoZaDana)];
          const digits = s.jedinica === "g" ? 0 : 1;
          return (
            <li key={s.idPiva} className={`rounded-2xl p-4 ring-1 ${st.bg} ${st.ring}`}>
              <div className="flex items-start justify-between gap-3">
                <span className="min-w-0 break-words text-sm font-medium leading-tight text-white">
                  {s.nazivPiva}
                  {s.tipMerenja === "kesa" && <span className="ml-1 text-[11px] text-white/40">(program)</span>}
                </span>
                <span className={`shrink-0 text-lg font-semibold tabular-nums ${st.text}`}>
                  {daysText(s.dovoljnoZaDana)}
                </span>
              </div>
              <div className="mt-2 flex gap-4 text-xs text-white/60">
                <span>
                  Stanje{" "}
                  <span className="tabular-nums text-white/85">
                    {fmt(s.stanje, digits)} {s.jedinica}
                  </span>
                </span>
                <span>
                  Dnevno{" "}
                  <span className="tabular-nums text-white/85">
                    {s.prosekDnevno === null ? "–" : `${fmt(s.prosekDnevno, digits)} ${s.jedinica}`}
                  </span>
                </span>
              </div>
            </li>
          );
        })}
      </ul>

      <p className="text-[11px] text-white/40">
        Još = stanje ÷ prosečna dnevna potrošnja. Bure: vaga. Kesa: PROGRAM (brojač ne pokazuje koliko je ostalo).
        Crveno: manje od {STOCK_RED_DAYS} dana, žuto: manje od {STOCK_YELLOW_DAYS}. Ne zavisi od izabranog perioda u
        tabu „Potrošnja“.
      </p>
    </section>
  );
}

export default StockCard;
