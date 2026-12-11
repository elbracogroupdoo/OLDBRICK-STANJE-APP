import { getAllReportDates, getInventoryResetDates } from "../api/helpers";
import { useMemo, useState, useEffect, useRef } from "react";
import { ClipboardCheck, ChevronLeft, ChevronRight } from "lucide-react";
import { ringProgress } from "../utils/ringProgress";

function pad2(n) {
  return String(n).padStart(2, "0");
}

function toISODate(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function parseISO(value) {
  // value: "YYYY-MM-DD"
  if (!value) return null;
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function startOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function daysInMonth(date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
}

// Monday-first index: Mon=0 ... Sun=6
function mondayIndex(jsDay) {
  return (jsDay + 6) % 7;
}

function formatSr(iso) {
  const d = parseISO(iso);
  return d ? `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()}.` : "-";
}

const RING_R = 21;
const RING_C = 2 * Math.PI * RING_R;

// Kruzic oko datuma dok se kreira nalog: krece od 12h i puni se u smeru kazaljke.
function DayRing({ status, onFinished }) {
  const [progress, setProgress] = useState(0);
  const startRef = useRef(0);
  const doneAtRef = useRef(null);
  const finishedRef = useRef(onFinished);

  useEffect(() => {
    finishedRef.current = onFinished;
  }, [onFinished]);

  useEffect(() => {
    startRef.current = performance.now();
    let raf;
    const tick = () => {
      const r = ringProgress(
        performance.now() - startRef.current,
        doneAtRef.current,
      );
      setProgress(r.progress);
      if (r.finished) {
        finishedRef.current?.();
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Odgovor stigao (ili greska): od sada se kruzic dopunjava do kraja.
  useEffect(() => {
    if (status !== "running" && doneAtRef.current == null) {
      doneAtRef.current = performance.now() - startRef.current;
    }
  }, [status]);

  const color = status === "error" ? "#ef4444" : "#22c55e";

  return (
    <svg
      viewBox="0 0 48 48"
      className="pointer-events-none absolute inset-0 m-auto h-11 w-11 sm:h-12 sm:w-12"
      aria-hidden="true"
    >
      <circle
        cx="24"
        cy="24"
        r={RING_R}
        fill="none"
        strokeWidth="3"
        className="stroke-white/15"
      />
      <circle
        cx="24"
        cy="24"
        r={RING_R}
        fill="none"
        stroke={color}
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray={RING_C}
        strokeDashoffset={RING_C * (1 - progress / 100)}
        transform="rotate(-90 24 24)"
      />
    </svg>
  );
}

function Calendar({
  value,
  onChange,
  label = "Datum",
  calendarPatch,
  creating,
  onCreatingFinished,
}) {
  const selected = useMemo(() => parseISO(value), [value]);

  const [viewDate, setViewDate] = useState(() => selected ?? new Date());
  const [markedMap, setMarkedMap] = useState(new Map());
  const [inventoryResetSet, setInventoryResetSet] = useState(new Set());
  const [poppedDate, setPoppedDate] = useState(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const dates = await getAllReportDates();

        const map = new Map();
        for (const d of dates) {
          map.set(d.datum, d.idNaloga);
        }

        if (!cancelled) setMarkedMap(map);
      } catch (e) {
        console.error("Failed to load report dates:", e);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const res = await getInventoryResetDates();

        const set = new Set(res.map((x) => x.datumPopisa.slice(0, 10)));

        if (!cancelled) setInventoryResetSet(set);
      } catch (e) {
        console.error("Failed to load inventory reset dates:", e);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (selected) setViewDate(selected);
  }, [value]);

  useEffect(() => {
    if (!calendarPatch?.type) return;

    setMarkedMap((prev) => {
      const next = new Map(prev);

      // ADD: imamo datum + idNaloga
      if (
        calendarPatch.type === "add" &&
        calendarPatch.datum &&
        calendarPatch.idNaloga
      ) {
        next.set(calendarPatch.datum, calendarPatch.idNaloga);
        return next;
      }

      // REMOVE: ako imamo datum, brisemo direktno
      if (calendarPatch.type === "remove" && calendarPatch.datum) {
        next.delete(calendarPatch.datum);
        return next;
      }

      // REMOVE: ako nemamo datum, ali imamo idNaloga -> nadjii datum i obrisi
      if (calendarPatch.type === "remove" && calendarPatch.idNaloga) {
        for (const [datumKey, nalogId] of next.entries()) {
          if (nalogId === calendarPatch.idNaloga) {
            next.delete(datumKey);
            break;
          }
        }
        return next;
      }

      return next;
    });
  }, [calendarPatch]);

  useEffect(() => {
    if (!poppedDate) return;
    const t = setTimeout(() => setPoppedDate(null), 450);
    return () => clearTimeout(t);
  }, [poppedDate]);

  const monthTitle = useMemo(() => {
    return viewDate.toLocaleString("sr-Latn-RS", {
      month: "long",
      year: "numeric",
    });
  }, [viewDate]);

  const grid = useMemo(() => {
    const first = startOfMonth(viewDate);
    const total = daysInMonth(viewDate);
    const leading = mondayIndex(first.getDay());

    const days = [];

    // leading blanks from previous month
    for (let i = 0; i < leading; i++) days.push(null);

    // current month days
    for (let day = 1; day <= total; day++) {
      days.push(new Date(viewDate.getFullYear(), viewDate.getMonth(), day));
    }

    // trailing blanks to fill 6 rows (42 cells)
    while (days.length < 42) days.push(null);

    return days;
  }, [viewDate]);

  const weekdays = ["Pon", "Uto", "Sre", "Čet", "Pet", "Sub", "Ned"];

  const pick = (iso) => onChange(iso, { hasReport: markedMap.has(iso) });

  const goPrevMonth = () =>
    setViewDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1));

  const goNextMonth = () =>
    setViewDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1));

  const goToday = () => {
    const t = new Date();
    setViewDate(new Date(t.getFullYear(), t.getMonth(), 1));
    pick(toISODate(t));
  };

  const selectedISO = selected ? toISODate(selected) : null;
  const todayISO = toISODate(new Date());

  const navBtn =
    "flex h-9 w-9 items-center justify-center rounded-full bg-white/5 text-white/80 transition hover:bg-white/10 hover:text-white active:scale-95";

  return (
    <div className="w-full max-w-lg mx-auto">
      <div className="mb-2 text-sm text-white/70">{label}</div>

      <div className="rounded-2xl border border-white/10 bg-white/5 p-3 shadow-lg sm:p-4">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={goPrevMonth}
            className={navBtn}
            aria-label="Prethodni mesec"
          >
            <ChevronLeft size={18} />
          </button>

          <div className="flex items-center gap-2">
            <div className="text-base font-semibold capitalize text-white">
              {monthTitle}
            </div>
            <button
              type="button"
              onClick={goToday}
              className="rounded-full border border-[#FACC15]/40 px-2.5 py-0.5 text-xs font-medium text-[#FACC15] transition hover:bg-[#FACC15]/10"
            >
              Danas
            </button>
          </div>

          <button
            type="button"
            onClick={goNextMonth}
            className={navBtn}
            aria-label="Sledeći mesec"
          >
            <ChevronRight size={18} />
          </button>
        </div>

        {/* Weekdays */}
        <div className="mt-4 grid grid-cols-7 gap-1 text-[11px] font-medium uppercase tracking-wide text-white/45">
          {weekdays.map((w) => (
            <div key={w} className="text-center py-1">
              {w}
            </div>
          ))}
        </div>

        {/* Grid */}
        <div className="mt-1 grid grid-cols-7 gap-1">
          {grid.map((d, idx) => {
            if (!d) return <div key={idx} className="h-12 sm:h-14" />;

            const iso = toISODate(d);
            const isSelected = selectedISO === iso;
            const isToday = iso === todayISO;
            const isRingHere = creating?.datum === iso;
            const isMarked = markedMap.has(iso) && !isRingHere;
            const isInventoryReset = inventoryResetSet.has(iso);

            const circle = [
              "relative inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full text-sm sm:text-base transition",
              isSelected
                ? "bg-[#FACC15] text-black font-semibold shadow-md shadow-[#FACC15]/20"
                : isInventoryReset
                  ? "bg-blue-500 text-white font-medium"
                  : isMarked
                    ? "bg-emerald-500/20 text-green-300 font-medium ring-1 ring-emerald-400/40"
                    : "text-white/85 group-hover:bg-white/10",
              !isSelected && isToday ? "ring-2 ring-[#FACC15]/70" : "",
              poppedDate === iso ? "cal-pop" : "",
            ].join(" ");

            return (
              <button
                key={idx}
                type="button"
                onClick={() => pick(iso)}
                className="group relative flex h-12 w-full items-center justify-center rounded-xl sm:h-14"
                aria-label={formatSr(iso)}
                aria-pressed={isSelected}
              >
                <span className={circle}>
                  {d.getDate()}
                  {isMarked && !isInventoryReset && (
                    <span
                      className={[
                        "absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full",
                        isSelected ? "bg-black/60" : "bg-green-300",
                      ].join(" ")}
                    />
                  )}
                </span>

                {isInventoryReset && !isSelected && (
                  <ClipboardCheck
                    size={12}
                    className="absolute top-0.5 right-0.5 text-blue-300"
                  />
                )}

                {isRingHere && (
                  <DayRing
                    key={creating.datum}
                    status={creating.status}
                    onFinished={() => {
                      if (creating.status !== "error") setPoppedDate(iso);
                      onCreatingFinished?.();
                    }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Legend + selected */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs text-white/60">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/40 ring-1 ring-emerald-400/60" />
              Nalog
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-blue-500" />
              Popis
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full ring-2 ring-[#FACC15]/70" />
              Danas
            </span>
          </div>
          <div>
            Izabrano: <span className="text-white">{formatSr(value)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Calendar;
