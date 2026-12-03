import {
  ArrowDown,
  ArrowUp,
  Info,
  Minus,
  Monitor,
  Scale,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import InfoTip from "./InfoTip.jsx";
import { fmt, longDate, shortDate, signed, valueColor } from "./periodUtils";

function periodText(p) {
  return p.from === p.to
    ? longDate(p.from)
    : `${shortDate(p.from)} – ${shortDate(p.to)}`;
}

// Procenat promene prosecne dnevne vrednosti + objasnjenje (hover / dodir).
// `goodWhen`: "up" | undefined (neutralno)
function Delta({
  pct,
  goodWhen,
  metric,
  unit,
  currentAvg,
  previousAvg,
  current,
  previous,
  hint,
  signedAvg = false,
}) {
  if (pct === null || pct === undefined) return null;

  // znak ispred proseka samo za manjak (tamo je znak bitan)
  const avgText = (v) => (signedAvg ? signed(v, 1) : fmt(v, 1));

  const rounded = Math.round(pct * 10) / 10;
  const Icon = rounded > 0 ? ArrowUp : rounded < 0 ? ArrowDown : Minus;

  let color = "text-white/60";
  if (rounded !== 0 && goodWhen) {
    color = rounded > 0 ? "text-green-400" : "text-red-400";
  }

  const abs = fmt(Math.abs(rounded), 1);
  const direction =
    rounded > 0
      ? `${abs}% više nego u prethodnom periodu.`
      : rounded < 0
        ? `${abs}% manje nego u prethodnom periodu.`
        : "Isto kao u prethodnom periodu.";

  return (
    <InfoTip
      label={`Objašnjenje promene: ${metric}`}
      className={`inline-flex shrink-0 items-center gap-1 pb-1 text-xs font-medium ${color}`}
      trigger={
        <>
          <Icon size={12} strokeWidth={2.6} />
          <span className="underline decoration-dotted underline-offset-2">{abs}%</span>
          <Info size={11} className="opacity-60" />
        </>
      }
      title={`${metric}: ${rounded > 0 ? "+" : rounded < 0 ? "−" : ""}${abs}%`}
    >
      <p>
        Poredi se <b>prosečna dnevna vrednost</b>, ne ukupan zbir, jer periodi mogu imati različit
        broj dana.
      </p>
      <p>
        Ovaj period ({periodText(current)}, {current.dana} {current.dana === 1 ? "dan" : "dana"}):{" "}
        <b>
          {avgText(currentAvg)} {unit}/dan
        </b>
        .
      </p>
      <p>
        Prethodni period ({periodText(previous)}, {previous.dana}{" "}
        {previous.dana === 1 ? "dan" : "dana"}):{" "}
        <b>
          {avgText(previousAvg)} {unit}/dan
        </b>
        .
      </p>
      <p>{direction}</p>
      {hint && <p className="text-white/60">{hint}</p>}
    </InfoTip>
  );
}

function Card({ icon, title, value, unit, valueClass = "text-white", caption, delta }) {
  return (
    <div className="rounded-2xl bg-[#2A2F36] p-4 ring-1 ring-white/10">
      <div className="flex items-center gap-2 text-xs text-white/60">
        {icon}
        <span>{title}</span>
      </div>
      <div className="mt-2 flex items-end justify-between gap-2">
        <div className={`text-2xl font-semibold tabular-nums ${valueClass}`}>
          {value}
          <span className="ml-1 text-sm font-normal text-white/50">{unit}</span>
        </div>
        {delta}
      </div>
      <div className="mt-1 text-[11px] leading-tight text-white/40">{caption}</div>
    </div>
  );
}

function SummaryCards({ summary, minPrevDays = 3 }) {
  const { current, previous, promena } = summary;
  const canCompare = previous.dana >= minPrevDays;

  const perDay = (total, days) => (days ? total / days : 0);
  const avg = (total) => fmt(perDay(total, current.dana), 1);

  // zajednicki podaci za objasnjenje procenta
  const shared = (metric, unit, curTotal, prevTotal) => ({
    metric,
    unit,
    current,
    previous,
    currentAvg: perDay(curTotal, current.dana),
    previousAvg: perDay(prevTotal, previous.dana),
  });

  return (
    <section aria-label="Pregled perioda" className="space-y-2">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card
          icon={<Scale size={14} />}
          title="Vaga"
          value={fmt(current.vagaPotrosnja)}
          unit="L"
          caption={`prosek ${avg(current.vagaPotrosnja)} L/dan`}
          delta={
            canCompare && (
              <Delta
                pct={promena.vagaPct}
                {...shared("Potrošnja na vagi", "L", current.vagaPotrosnja, previous.vagaPotrosnja)}
              />
            )
          }
        />
        <Card
          icon={<Monitor size={14} />}
          title="POS"
          value={fmt(current.posPotrosnja)}
          unit="L"
          caption={`prosek ${avg(current.posPotrosnja)} L/dan`}
          delta={
            canCompare && (
              <Delta
                pct={promena.posPct}
                {...shared("Potrošnja po POS-u", "L", current.posPotrosnja, previous.posPotrosnja)}
              />
            )
          }
        />
        <Card
          icon={<TriangleAlert size={14} />}
          title="Manjak"
          value={signed(current.odstupanje)}
          unit="L"
          valueClass={valueColor(current.odstupanje)}
          caption="POS − vaga, neto (bez kafe)"
          delta={
            canCompare && (
              <Delta
                pct={promena.odstupanjePct}
                goodWhen="up"
                signedAvg
                hint="Manjak je negativan kad je izašlo više piva nego što je otkucano. Zeleno ↑ znači manji manjak (bolje), crveno ↓ veći manjak (gore)."
                {...shared("Manjak", "L", current.odstupanje, previous.odstupanje)}
              />
            )
          }
        />
        <Card
          icon={<Trash2 size={14} />}
          title="Otpis (kanta)"
          value={fmt(current.otpis)}
          unit="L"
          caption="izmereno prosuto"
          delta={
            canCompare && (
              <Delta
                pct={promena.otpisPct}
                {...shared("Otpis (kanta)", "L", current.otpis, previous.otpis)}
              />
            )
          }
        />
      </div>

      <p className="px-1 text-xs text-white/40">
        {current.dana} {current.dana === 1 ? "dan" : "dana"} u periodu
        {canCompare
          ? ` · procenti porede prosečnu dnevnu vrednost sa prethodnim periodom (${previous.dana} ${previous.dana === 1 ? "dan" : "dana"}), dodirni procenat za objašnjenje`
          : previous.dana === 0
            ? " · nema podataka za prethodni period"
            : ` · prethodni period ima premalo dana za poređenje (${previous.dana})`}
      </p>
    </section>
  );
}

export default SummaryCards;
