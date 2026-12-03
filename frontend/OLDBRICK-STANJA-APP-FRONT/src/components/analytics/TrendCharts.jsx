import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useTheme } from "../../theme/theme";
import { fmt, signed } from "./periodUtils";

// Boje grafika po temi (recharts ne cita Tailwind klase)
const PALETTES = {
  dark: {
    grid: "rgba(255,255,255,0.06)",
    tick: "rgba(255,255,255,0.6)",
    zero: "rgba(255,255,255,0.25)",
    vaga: "#FACC15",
    pos: "#38BDF8",
    minus: "#F87171",
    plus: "#4ADE80",
    neutral: "rgba(255,255,255,0.7)",
    tipBg: "#20242B",
    tipBorder: "rgba(255,255,255,0.12)",
    tipText: "#FFFFFF",
    cursor: "rgba(255,255,255,0.05)",
  },
  light: {
    grid: "rgba(15,23,42,0.08)",
    tick: "rgba(15,23,42,0.65)",
    zero: "rgba(15,23,42,0.3)",
    vaga: "#CA8A04",
    pos: "#0284C7",
    minus: "#DC2626",
    plus: "#16A34A",
    neutral: "rgba(15,23,42,0.7)",
    tipBg: "#FFFFFF",
    tipBorder: "rgba(15,23,42,0.15)",
    tipText: "#0F172A",
    cursor: "rgba(15,23,42,0.05)",
  },
};

// "2026-11-05" -> "5.11.", "2026-11" -> "11/26"
function tickLabel(label) {
  const parts = label.split("-");
  if (parts.length === 2) return `${Number(parts[1])}/${parts[0].slice(2)}`;
  return `${Number(parts[2])}.${Number(parts[1])}.`;
}

// Objasnjenje za grafik manjka: negativno crveno, pozitivno zeleno (recharts bi inace
// koristio podrazumevanu boju teksta)
function ManjakTooltip({ active, payload, label, palette }) {
  if (!active || !payload?.length) return null;

  const value = payload[0].value;
  const color = value < 0 ? palette.minus : value > 0 ? palette.plus : palette.neutral;

  return (
    <div
      style={{
        background: palette.tipBg,
        border: `1px solid ${palette.tipBorder}`,
        borderRadius: 12,
        color: palette.tipText,
        fontSize: 12,
        padding: "8px 12px",
      }}
    >
      <div style={{ marginBottom: 2 }}>{tickLabel(label)}</div>
      <div style={{ color, fontWeight: 600 }}>Manjak: {signed(value)} L</div>
    </div>
  );
}

function TrendCharts({ trend }) {
  const theme = useTheme();
  const p = PALETTES[theme];

  const points = trend?.points ?? [];
  if (points.length < 2) return null;

  const bucketName = { day: "po danima", week: "po nedeljama", month: "po mesecima" }[trend.bucket];

  const axisProps = {
    stroke: p.tick,
    tick: { fontSize: 11, fill: p.tick },
    tickLine: false,
    axisLine: false,
  };

  const tooltipStyle = {
    backgroundColor: p.tipBg,
    border: `1px solid ${p.tipBorder}`,
    borderRadius: 12,
    color: p.tipText,
    fontSize: 12,
  };

  return (
    <section aria-label="Trend" className="rounded-2xl bg-[#2A2F36] p-4 ring-1 ring-white/10">
      <h2 className="text-base font-semibold text-white">
        Trend potrošnje <span className="text-xs font-normal text-white/40">{bucketName}</span>
      </h2>

      <div className="mt-4 h-56">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 5, right: 8, left: -18, bottom: 0 }}>
            <CartesianGrid stroke={p.grid} vertical={false} />
            <XAxis dataKey="label" tickFormatter={tickLabel} {...axisProps} minTickGap={16} />
            <YAxis {...axisProps} width={44} />
            <Tooltip
              contentStyle={tooltipStyle}
              labelStyle={{ color: p.tipText }}
              labelFormatter={tickLabel}
              formatter={(v, name) => [`${fmt(v)} L`, name]}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Line type="monotone" dataKey="vaga" name="Vaga" stroke={p.vaga} strokeWidth={2.5} dot={false} />
            <Line type="monotone" dataKey="pos" name="POS" stroke={p.pos} strokeWidth={2.5} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <h3 className="mt-5 text-sm font-medium text-white/80">
        Manjak (POS − vaga) <span className="text-xs font-normal text-white/40">negativno = manjak</span>
      </h3>
      <div className="mt-2 h-36">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={points} margin={{ top: 5, right: 8, left: -18, bottom: 0 }}>
            <CartesianGrid stroke={p.grid} vertical={false} />
            <XAxis dataKey="label" tickFormatter={tickLabel} {...axisProps} minTickGap={16} />
            <YAxis {...axisProps} width={44} />
            <Tooltip
              cursor={{ fill: p.cursor }}
              content={(props) => <ManjakTooltip {...props} palette={p} />}
            />
            <ReferenceLine y={0} stroke={p.zero} />
            <Bar dataKey="odstupanje" radius={[3, 3, 3, 3]}>
              {points.map((pt) => (
                <Cell key={pt.label} fill={pt.odstupanje < 0 ? p.minus : p.plus} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

export default TrendCharts;
