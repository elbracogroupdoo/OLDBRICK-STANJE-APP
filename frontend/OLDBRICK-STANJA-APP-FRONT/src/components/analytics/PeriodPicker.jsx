import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTheme } from "../../theme/theme";

function PeriodPicker({
  types,
  type,
  onType,
  label,
  sub,
  canPrev,
  canNext,
  onPrev,
  onNext,
  popisOptions,
  popisValue,
  onPopis,
  range,
  onRange,
}) {
  const theme = useTheme();

  const arrow =
    "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/5 text-white ring-1 ring-white/10 transition active:bg-white/15 disabled:opacity-30";

  const dateInput =
    "w-full rounded-xl bg-white/5 px-3 py-2 text-sm text-white ring-1 ring-white/10 outline-none focus:ring-white/30";

  return (
    <div className="space-y-3">
      {/* Tip perioda */}
      <div
        role="tablist"
        aria-label="Tip perioda"
        className="grid gap-1 sm:max-w-lg sm:gap-1.5"
        style={{ gridTemplateColumns: `repeat(${types.length}, minmax(0, 1fr))` }}
      >
        {types.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={type === t.id}
            onClick={() => onType(t.id)}
            className={[
              "cursor-pointer rounded-full px-0.5 py-2 text-[12px] font-medium transition sm:px-1 sm:text-sm",
              type === t.id
                ? "bg-[#FACC15] text-[#20242B]"
                : "bg-white/5 text-white/70 ring-1 ring-white/10 hover:bg-white/10",
            ].join(" ")}
          >
            {t.label}
          </button>
        ))}
      </div>

      {type === "range" && range ? (
        /* Proizvoljan opseg datuma */
        <div className="space-y-3 md:max-w-xl">
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1 text-xs text-white/60">
              Od
              <input
                type="date"
                value={range.from}
                min={range.min ?? undefined}
                max={range.max ?? undefined}
                onChange={(e) => onRange(e.target.value, range.to)}
                style={{ colorScheme: theme }}
                className={dateInput}
              />
            </label>
            <label className="grid gap-1 text-xs text-white/60">
              Do
              <input
                type="date"
                value={range.to}
                min={range.min ?? undefined}
                max={range.max ?? undefined}
                onChange={(e) => onRange(range.from, e.target.value)}
                style={{ colorScheme: theme }}
                className={dateInput}
              />
            </label>
          </div>

          {range.presets?.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-white/50">Prečice:</span>
              {range.presets.map((p) => {
                const active = p.from === range.from && p.to === range.to;
                return (
                  <button
                    key={p.label}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onRange(p.from, p.to)}
                    className={[
                      "cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium transition",
                      active
                        ? "bg-white/15 text-white ring-1 ring-white/30"
                        : "bg-white/5 text-white/70 ring-1 ring-white/10 hover:bg-white/10",
                    ].join(" ")}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          )}

          {range.valid && sub && <div className="text-xs text-white/60">{label} · {sub}</div>}
        </div>
      ) : (
        /* Navigacija po periodu */
        <div className="flex items-center gap-2 md:max-w-xl">
          <button
            type="button"
            className={arrow}
            onClick={onPrev}
            disabled={!canPrev}
            aria-label="Prethodni period"
          >
            <ChevronLeft size={20} />
          </button>

          <div className="min-w-0 flex-1 text-center">
            {type === "popis" && popisOptions?.length > 0 ? (
              <select
                value={popisValue}
                onChange={(e) => onPopis(Number(e.target.value))}
                aria-label="Izaberi period po popisu"
                className="w-full rounded-xl bg-white/5 px-3 py-2 text-center text-sm font-semibold text-white ring-1 ring-white/10 outline-none focus:ring-white/30"
              >
                {popisOptions.map((o) => (
                  <option key={o.value} value={o.value} className="bg-[#2A2F36]">
                    {o.label}
                  </option>
                ))}
              </select>
            ) : (
              <div className="truncate text-base font-semibold text-white">{label}</div>
            )}
            {sub && <div className="mt-1 truncate text-xs text-white/60">{sub}</div>}
          </div>

          <button
            type="button"
            className={arrow}
            onClick={onNext}
            disabled={!canNext}
            aria-label="Sledeći period"
          >
            <ChevronRight size={20} />
          </button>
        </div>
      )}
    </div>
  );
}

export default PeriodPicker;
