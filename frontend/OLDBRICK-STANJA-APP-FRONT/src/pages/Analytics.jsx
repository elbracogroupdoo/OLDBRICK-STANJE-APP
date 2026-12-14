import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import {
  getAnalyticsBeers,
  getAnalyticsSummary,
  getAnalyticsTrend,
  getInventoryDifferences,
  getInventoryPeriods,
  getRestocks,
  getStock,
  getSuspiciousDays,
  getWeekdays,
} from "../api/analyticsApi";
import PeriodPicker from "../components/analytics/PeriodPicker.jsx";
import SummaryCards from "../components/analytics/SummaryCards.jsx";
import TrendCharts from "../components/analytics/TrendCharts.jsx";
import BeerRanking from "../components/analytics/BeerRanking.jsx";
import KafaCard from "../components/analytics/KafaCard.jsx";
import InventoryDifferences from "../components/analytics/InventoryDifferences.jsx";
import SuspiciousDays from "../components/analytics/SuspiciousDays.jsx";
import WeekdaysCard from "../components/analytics/WeekdaysCard.jsx";
import RestocksCard from "../components/analytics/RestocksCard.jsx";
import StockCard from "../components/analytics/StockCard.jsx";
import { lowStockCount } from "../components/analytics/stockUtils";
import {
  addDays,
  calendarPeriod,
  daysBetween,
  longDate,
  periodLabel,
  popisLabel,
  popisRange,
  previousPeriod,
  shiftAnchor,
} from "../components/analytics/periodUtils";

const TYPES = [
  { id: "day", label: "Dan" },
  { id: "week", label: "Nedelja" },
  { id: "month", label: "Mesec" },
  { id: "year", label: "Godina" },
  { id: "popis", label: "Popis" },
  { id: "range", label: "Opseg" },
];

const VIEWS = [
  { id: "potrosnja", label: "Potrošnja" },
  { id: "zaliha", label: "Zaliha" },
];

function trendBucket(type, from, to) {
  if (type === "day") return null;
  if (type === "year") return "month";
  const days = daysBetween(from, to);
  if (days > 180) return "month";
  return days > 62 ? "week" : "day";
}

function Skeleton({ className }) {
  return <div className={`animate-pulse rounded-2xl bg-white/5 ${className}`} />;
}

function errorMessage(error) {
  if (error?.response?.status === 401) {
    return "Sesija je istekla. Prijavi se ponovo.";
  }
  return "Greška pri učitavanju podataka. Pokušaj ponovo.";
}

function Analytics() {
  // ----- Periodi po popisima (daju i opseg datuma koji postoji u bazi) -----
  const [periodsState, setPeriodsState] = useState({ loaded: false, periods: [], error: null });

  useEffect(() => {
    let cancelled = false;
    getInventoryPeriods()
      .then((periods) => {
        if (!cancelled) setPeriodsState({ loaded: true, periods: periods ?? [], error: null });
      })
      .catch((error) => {
        if (!cancelled) setPeriodsState({ loaded: true, periods: [], error });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const { periods } = periodsState;

  // ----- Tab i zaliha (trenutno stanje, ne zavisi od perioda; ucitava se odmah zbog oznake na tabu) -----
  const [view, setView] = useState("potrosnja");
  const [stock, setStock] = useState(null);

  useEffect(() => {
    let cancelled = false;
    getStock()
      .then((s) => {
        if (!cancelled) setStock(s);
      })
      .catch(() => {
        if (!cancelled) setStock({ items: [] });   // "Nema podataka", ostatak Analitike radi
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // ----- Izbor perioda -----
  const [type, setType] = useState("popis");
  const [anchor, setAnchor] = useState(null);       // datum unutar izabranog kalendarskog perioda
  const [popisIdx, setPopisIdx] = useState(null);   // null = poslednji (tekuci) period
  const [range, setRange] = useState({ from: null, to: null }); // proizvoljan opseg (Od-Do)

  // Sortiranje rang liste piva (cuva se kad se menja period)
  const [beerSort, setBeerSort] = useState({ key: "vaga", dir: "desc" });

  const minDate = periods[0]?.from ?? null;
  const maxDate = periods[periods.length - 1]?.to ?? null;

  // Podrazumevani opseg: poslednjih 30 dana podataka
  const defaultRange = useMemo(() => {
    if (!minDate || !maxDate) return { from: null, to: null };
    const from = addDays(maxDate, -29);
    return { from: from < minDate ? minDate : from, to: maxDate };
  }, [minDate, maxDate]);

  // Prečice za opseg (bez duplikata kad je podataka malo)
  const rangePresets = useMemo(() => {
    if (!minDate || !maxDate) return [];
    const startFor = (n) => {
      const from = addDays(maxDate, -(n - 1));
      return from < minDate ? minDate : from;
    };
    const all = [
      { label: "7 dana", from: startFor(7), to: maxDate },
      { label: "30 dana", from: startFor(30), to: maxDate },
      { label: "90 dana", from: startFor(90), to: maxDate },
      { label: "Sve", from: minDate, to: maxDate },
    ];
    return all.filter((p, i) => all.findIndex((q) => q.from === p.from) === i);
  }, [minDate, maxDate]);

  const selection = useMemo(() => {
    if (periods.length === 0) return null;

    if (type === "range") {
      const from = range.from ?? defaultRange.from;
      const to = range.to ?? defaultRange.to;
      const valid = Boolean(from && to && from <= to);

      return {
        type,
        idx: null,
        period: { from, to },
        compare: null,                                  // prethodni period iste duzine (backend)
        label: valid ? `${longDate(from)} – ${longDate(to)}` : "Opseg",
        sub: valid ? `${daysBetween(from, to)} kalendarskih dana` : null,
        popisDatum: null,
        bucket: valid ? trendBucket(type, from, to) : null,
        canPrev: false,
        canNext: false,
        valid,
      };
    }

    if (type === "popis") {
      const idx = Math.min(Math.max(popisIdx ?? periods.length - 1, 0), periods.length - 1);
      const cur = periods[idx];
      const prev = idx > 0 ? periods[idx - 1] : null;
      const period = { from: cur.from, to: cur.to };

      return {
        type,
        idx,
        period,
        compare: prev ? { from: prev.from, to: prev.to } : null,
        label: popisLabel(cur),
        sub: popisRange(cur),
        popisDatum: cur.popisDatum ?? null,
        bucket: trendBucket(type, period.from, period.to),
        canPrev: idx > 0,
        canNext: idx < periods.length - 1,
      };
    }

    const period = calendarPeriod(type, anchor ?? maxDate);
    return {
      type,
      idx: null,
      period,
      compare: previousPeriod(type, period),
      label: periodLabel(type, period),
      sub: null,
      popisDatum: null,
      bucket: trendBucket(type, period.from, period.to),
      canPrev: period.from > minDate,
      canNext: period.to < maxDate,
    };
  }, [periods, type, anchor, popisIdx, range, defaultRange, minDate, maxDate]);

  function changeType(next) {
    setType(next);
    setAnchor(null);
    setPopisIdx(null);
    setRange({ from: null, to: null });
  }

  // Klik na sumnjiv dan: prikaz "Dan" za taj datum
  function openDay(datum) {
    setType("day");
    setAnchor(datum);
    setPopisIdx(null);
    setRange({ from: null, to: null });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function step(dir) {
    if (!selection) return;
    if (selection.type === "popis") {
      setPopisIdx(selection.idx + dir);
    } else {
      setAnchor(shiftAnchor(selection.type, selection.period.from, dir));
    }
  }

  // ----- Podaci za izabrani period -----
  const key = selection
    ? [
        selection.type,
        selection.period.from,
        selection.period.to,
        selection.compare?.from ?? "",
        selection.compare?.to ?? "",
        selection.bucket ?? "",
        selection.popisDatum ?? "",
      ].join("|")
    : null;

  const [dataState, setDataState] = useState({ key: null, data: null, error: null });

  useEffect(() => {
    if (!selection || selection.valid === false) return undefined;

    let cancelled = false;
    const { from, to } = selection.period;

    Promise.all([
      getAnalyticsSummary({
        from,
        to,
        compareFrom: selection.compare?.from,
        compareTo: selection.compare?.to,
      }),
      getAnalyticsBeers(from, to),
      selection.bucket ? getAnalyticsTrend(from, to, selection.bucket) : Promise.resolve(null),
      selection.popisDatum ? getInventoryDifferences(selection.popisDatum) : Promise.resolve(null),
      getSuspiciousDays(from, to),
      selection.type === "day" ? Promise.resolve(null) : getWeekdays(from, to),
      getRestocks(from, to),
    ])
      .then(([summary, beers, trend, differences, suspicious, weekdays, restocks]) => {
        if (!cancelled)
          setDataState({
            key,
            data: { summary, beers, trend, differences, suspicious, weekdays, restocks },
            error: null,
          });
      })
      .catch((error) => {
        if (!cancelled) setDataState({ key, data: null, error });
      });

    return () => {
      cancelled = true;
    };
  }, [selection, key]);

  const validSelection = selection !== null && selection.valid !== false;
  const loading = validSelection && dataState.key !== key;
  const { data, error } = dataState;

  const popisOptions = periods.map((p, i) => ({ value: i, label: popisLabel(p) }));

  // Backend odbio token (401): httpClient ga je vec obrisao; prijava pa nazad na Analitiku (task 029)
  if (periodsState.error?.response?.status === 401 || error?.response?.status === 401) {
    return <Navigate to="/login" replace state={{ from: "/all-reports" }} />;
  }

  // ----- Prikaz -----
  return (
    // -mx-8/-mt-8 poništava padding iz App.css (#root), text-left poništava centriranje
    <main className="-mx-8 -mt-8 px-4 pt-20 pb-6 text-left md:pb-10">
      <div className="mx-auto max-w-[1400px] space-y-5">
        <header>
          <h1 className="text-xl font-semibold text-white">Analitika</h1>
          <p className="mt-1 text-sm text-white/60">
            {view === "zaliha"
              ? "Koliko je ostalo i za koliko dana je dovoljno."
              : "Potrošnja piva po periodima i po popisima."}
          </p>
        </header>

        {/* Tabovi: Potrošnja (po periodima) | Zaliha (trenutno stanje) */}
        <div role="tablist" aria-label="Prikaz" className="flex gap-1.5">
          {VIEWS.map((v) => {
            const active = view === v.id;
            const low = v.id === "zaliha" ? lowStockCount(stock) : 0;
            return (
              <button
                key={v.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setView(v.id)}
                className={[
                  "inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition",
                  active
                    ? "bg-[#FACC15] text-[#20242B]"
                    : "bg-white/5 text-white/70 ring-1 ring-white/10 hover:bg-white/10",
                ].join(" ")}
              >
                {v.label}
                {low > 0 && (
                  <span
                    title={`${low} ${low === 1 ? "pivo ističe" : "piva ističu"} za manje od 3 dana`}
                    className={`rounded-full px-1.5 text-[11px] font-semibold ${
                      active ? "bg-[#20242B] text-red-300" : "bg-red-500/20 text-red-300"
                    }`}
                  >
                    {low}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {view === "zaliha" && <StockCard stock={stock} />}

        {view === "potrosnja" && !periodsState.loaded && (
          <div className="space-y-3">
            <Skeleton className="h-10" />
            <Skeleton className="h-28" />
            <Skeleton className="h-64" />
          </div>
        )}

        {view === "potrosnja" && periodsState.loaded && periodsState.error && (
          <div className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-200 ring-1 ring-red-500/20">
            {errorMessage(periodsState.error)}
          </div>
        )}

        {view === "potrosnja" && periodsState.loaded && !periodsState.error && periods.length === 0 && (
          <div className="rounded-xl bg-white/5 px-4 py-6 text-center text-sm text-white/70 ring-1 ring-white/10">
            Još nema unetih izveštaja.
          </div>
        )}

        {view === "potrosnja" && selection && (
          <>
            <PeriodPicker
              types={TYPES}
              type={type}
              onType={changeType}
              label={selection.label}
              sub={selection.sub}
              canPrev={selection.canPrev}
              canNext={selection.canNext}
              onPrev={() => step(-1)}
              onNext={() => step(1)}
              popisOptions={popisOptions}
              popisValue={selection.idx ?? 0}
              onPopis={setPopisIdx}
              range={{
                from: selection.period.from ?? "",
                to: selection.period.to ?? "",
                min: minDate,
                max: maxDate,
                valid: selection.valid !== false,
                presets: rangePresets,
              }}
              onRange={(from, to) => setRange({ from, to })}
            />

            {!validSelection && (
              <div className="rounded-xl bg-white/5 px-4 py-6 text-center text-sm text-white/70 ring-1 ring-white/10">
                Izaberi oba datuma. Datum „Od“ ne sme biti posle datuma „Do“.
              </div>
            )}

            {loading && (
              <div className="space-y-3" aria-busy="true">
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <Skeleton className="h-28" />
                  <Skeleton className="h-28" />
                  <Skeleton className="h-28" />
                  <Skeleton className="h-28" />
                </div>
                <Skeleton className="h-72" />
                <Skeleton className="h-64" />
              </div>
            )}

            {validSelection && !loading && error && (
              <div className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-200 ring-1 ring-red-500/20">
                {errorMessage(error)}
              </div>
            )}

            {validSelection && !loading && data && data.summary.current.dana === 0 && (
              <div className="rounded-xl bg-white/5 px-4 py-8 text-center text-sm text-white/70 ring-1 ring-white/10">
                Nema podataka za izabrani period.
              </div>
            )}

            {validSelection && !loading && data && data.summary.current.dana > 0 && (
              <div className="space-y-5">
                <SummaryCards
                  summary={data.summary}
                  minPrevDays={selection.type === "day" ? 1 : 3}
                />

                {/* Desktop: 3 kolone iste sirine; tablet: 2 (treca ispod, preko cele sirine); telefon: 1 */}
                <div className="grid items-start gap-5 lg:grid-cols-2 xl:grid-cols-3">
                  <div className="space-y-5">
                    <TrendCharts trend={data.trend} />
                    <WeekdaysCard weekdays={data.weekdays} />
                  </div>
                  <div className="space-y-5">
                    <BeerRanking
                      beers={data.beers.beers}
                      sort={beerSort}
                      onSort={setBeerSort}
                    />
                  </div>
                  <div className="grid items-start gap-5 lg:col-span-2 lg:grid-cols-2 xl:col-span-1 xl:grid-cols-1">
                    <RestocksCard restocks={data.restocks} />
                    <KafaCard kafa={data.beers.kafa} />
                    <InventoryDifferences
                      differences={data.differences}
                      popisDatum={selection.popisDatum}
                    />
                  </div>
                </div>

                <SuspiciousDays
                  key={key}
                  days={data.suspicious}
                  onOpenDay={selection.type === "day" ? null : openDay}
                />
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}

export default Analytics;
