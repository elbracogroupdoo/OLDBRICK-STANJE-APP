import { ArrowDown, ArrowUp } from "lucide-react";
import { fmt, signed, valueColor } from "./periodUtils";

// Kolone po kojima se moze sortirati (manjak = POS - vaga, negativno = manjak)
const SORT_FIELDS = [
  { key: "vaga", label: "Vaga", field: "vagaPotrosnja" },
  { key: "pos", label: "POS", field: "posPotrosnja" },
  { key: "manjak", label: "Manjak", field: "odstupanje" },
];

// Opis trenutnog poretka. Kod manjaka je rastuce = najveci manjak prvo (najnegativnije vrednosti).
const ORDER_TEXT = {
  vaga: { desc: "Najviše prvo", asc: "Najmanje prvo" },
  pos: { desc: "Najviše prvo", asc: "Najmanje prvo" },
  manjak: { asc: "Najveći manjak prvo", desc: "Najmanji manjak prvo" },
};

// Podrazumevani smer kad se izabere kolona: potrosnja od najvece, manjak od najveceg manjka
function defaultDir(key) {
  return key === "manjak" ? "asc" : "desc";
}

function Bar({ value, max, className }) {
  const width = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className="h-2 w-full rounded-full bg-white/5">
      <div
        className={`h-2 rounded-full ${className}`}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}

function BeerRanking({ beers, sort, onSort }) {
  if (!beers?.length) return null;

  const active = SORT_FIELDS.find((f) => f.key === sort.key) ?? SORT_FIELDS[0];
  const direction = sort.dir === "asc" ? 1 : -1;

  const sorted = [...beers].sort((a, b) => {
    const diff = a[active.field] - b[active.field];
    if (diff !== 0) return diff * direction;
    return a.nazivPiva.localeCompare(b.nazivPiva, "sr");
  });

  const max = Math.max(...beers.flatMap((b) => [b.vagaPotrosnja, b.posPotrosnja]), 0);
  const orderText = ORDER_TEXT[active.key][sort.dir];
  const DirIcon = sort.dir === "asc" ? ArrowUp : ArrowDown;

  return (
    <section aria-label="Rang lista piva" className="rounded-2xl bg-[#2A2F36] p-4 ring-1 ring-white/10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-white">Potrošnja po pivu</h2>
        <div className="flex items-center gap-3 text-xs text-white/60">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#FACC15]" /> Vaga
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-sky-400" /> POS
          </span>
        </div>
      </div>

      {/* Sortiranje */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-xs text-white/50">Sortiraj po:</span>
        <div role="group" aria-label="Sortiraj po" className="flex gap-1.5">
          {SORT_FIELDS.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={active.key === f.key}
              onClick={() => onSort({ key: f.key, dir: defaultDir(f.key) })}
              className={[
                "cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium transition",
                active.key === f.key
                  ? "bg-[#FACC15] text-[#20242B]"
                  : "bg-white/5 text-white/70 ring-1 ring-white/10 hover:bg-white/10",
              ].join(" ")}
            >
              {f.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => onSort({ key: active.key, dir: sort.dir === "asc" ? "desc" : "asc" })}
          aria-label={`Smer sortiranja: ${orderText}. Dodirni za promenu smera.`}
          title="Promeni smer sortiranja"
          className="ml-auto inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white/5 px-3 py-1.5 text-xs font-medium text-white/80 ring-1 ring-white/10 transition hover:bg-white/10"
        >
          <DirIcon size={14} strokeWidth={2.4} />
          {orderText}
        </button>
      </div>

      <ol className="mt-4 space-y-4">
        {sorted.map((b, i) => (
          <li key={b.idPiva}>
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex min-w-0 items-baseline gap-2">
                <span className="w-5 shrink-0 text-xs tabular-nums text-white/40">{i + 1}.</span>
                <span className="truncate text-sm font-medium text-white">{b.nazivPiva}</span>
              </div>
              <span
                className={`shrink-0 text-xs tabular-nums ${valueColor(b.odstupanje)} ${
                  active.key === "manjak" ? "font-bold" : "font-medium"
                }`}
              >
                {signed(b.odstupanje)} {b.jedinica}
              </span>
            </div>

            <div className="mt-2 space-y-1.5 pl-7">
              <div className="flex items-center gap-3">
                <Bar value={b.vagaPotrosnja} max={max} className="bg-[#FACC15]" />
                <span
                  className={`w-24 shrink-0 text-right text-xs tabular-nums ${
                    active.key === "vaga" ? "font-bold text-white" : "text-white/80"
                  }`}
                >
                  {fmt(b.vagaPotrosnja)} {b.jedinica}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <Bar value={b.posPotrosnja} max={max} className="bg-sky-400" />
                <span
                  className={`w-24 shrink-0 text-right text-xs tabular-nums ${
                    active.key === "pos" ? "font-bold text-white" : "text-white/80"
                  }`}
                >
                  {fmt(b.posPotrosnja)} {b.jedinica}
                </span>
              </div>
            </div>
          </li>
        ))}
      </ol>

      <p className="mt-4 text-[11px] text-white/40">
        Sortirano po: {active.label} · {orderText}. Broj desno od imena je razlika POS − vaga
        (negativno = manjak).
      </p>
    </section>
  );
}

export default BeerRanking;
