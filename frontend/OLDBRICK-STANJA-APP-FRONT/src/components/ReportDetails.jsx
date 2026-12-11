import { useMemo } from "react";
import ClipLoader from "react-spinners/ClipLoader";
import { AlertTriangle } from "lucide-react";

// Potrosnja ispod ove vrednosti (u litrima) bez unete dopune = upozorenje
const NEGATIVE_WARN_THRESHOLD = -5;

function ReportDetails({
  items,
  totals,
  sinceLastInventory,
  shortagePerBeer,
  detailsLoading,
}) {
  const shortageByBeerId = new Map(
    (shortagePerBeer ?? []).map((s) => [s.idPiva, s.totalManjak]),
  );

  const shortageClass = (val) => {
    if (detailsLoading) return "text-gray-500";
    if (val === 0) return "text-yellow-400";
    if (val < 0) return "text-red-400";
    return "text-green-400";
  };

  const shortageText = (val) =>
    detailsLoading ? <ClipLoader size={12} color="#FACC15" /> : val.toFixed(2);

  const articleOrder = [
    "Stara cigla svetla",
    "Stara cigla IPA",
    "Nektar",
    "Haineken",
    "Paulaner svetli",
    "Paulaner psenica",
    "Kozel tamno",
    "Blank",
    "Tuborg",
    "Lav",
    "Kafa",
  ];

  const orderMap = useMemo(() => {
    const m = new Map();
    articleOrder.forEach((name, idx) => m.set(name.toLowerCase().trim(), idx));
    return m;
  }, []);

  const sortedItems = useMemo(() => {
    const getIndex = (naziv) => {
      const key = (naziv ?? "").toLowerCase().trim();
      return orderMap.has(key) ? orderMap.get(key) : 9999;
    };

    return [...(items ?? [])]
      .filter((x) => x.isActive)
      .sort((a, b) => {
        const ai = getIndex(a.nazivPiva);
        const bi = getIndex(b.nazivPiva);

        if (ai !== bi) return ai - bi;

        return (a.nazivPiva ?? "").localeCompare(b.nazivPiva ?? "");
      });
  }, [items, orderMap]);

  if (!items || items.length === 0) return null;

  const spinner = <ClipLoader size={20} color="#FACC15" />;

  const fmt = (v) => Number(v ?? 0).toFixed(2);
  const fmtDate = (d) => {
    if (!d) return "—";
    const [y, m, day] = d.split("-");
    return `${day}.${m}.${y}`;
  };

  // Tocilice: prikazuju se samo kad pivo ima vise od jedne tocilice
  const tapsOf = (x) => (x.tocilice?.length > 1 ? x.tocilice : []);
  const fmtTap = (v) => (v == null ? "—" : Number(v).toFixed(2));
  const tapPot = (t) =>
    t.start != null && t.end != null
      ? (Number(t.end) - Number(t.start)).toFixed(2)
      : "—";

  // Dopuna dodata tog dana (iz tabele dopuna za taj nalog)
  const addedOf = (x) => Number(x.dodataKolicina ?? 0);
  const hasAdded = (x) => addedOf(x) > 0;
  const addedText = (x) => `+${addedOf(x).toFixed(2)}`;

  // Veliki minus bez unete dopune -> mozda je zaboravljena dopuna
  const isSuspicious = (x) =>
    !hasAdded(x) &&
    (Number(x.vagaPotrosnja) < NEGATIVE_WARN_THRESHOLD ||
      Number(x.posPotrosnja) < NEGATIVE_WARN_THRESHOLD);

  const visibleItems = sortedItems.filter(
    (x) => x.idPiva !== 1 && x.idPiva !== 2,
  );
  const suspiciousItems = visibleItems.filter(isSuspicious);

  const warningHint =
    "Velika negativna potrošnja – proveri da li su dodate nove količine";

  // Male linije "T1: ..", "T2: .." ispod ukupne vrednosti
  const tapLines = (taps, pick) =>
    taps.map((t) => (
      <div key={t.tocilica} className="text-xs text-gray-400">
        T{t.tocilica}: <span className="text-gray-200">{pick(t)}</span>
      </div>
    ));

  // Desktop: samo vrednosti, isti font kao glavna vrednost
  const tapValues = (taps, pick, cls = "font-medium") =>
    taps.map((t) => (
      <div key={t.tocilica} className={cls}>
        {pick(t)}
      </div>
    ));

  const invPeriod = sinceLastInventory
    ? `${fmtDate(sinceLastInventory.from)} – ${fmtDate(sinceLastInventory.to)}`
    : "—";

  const invVaga = sinceLastInventory
    ? fmt(sinceLastInventory.totalVagaFromInventoryPotrosnja)
    : spinner;
  const invPos = sinceLastInventory
    ? fmt(sinceLastInventory.totalPosFromInventoryPotrosnja)
    : spinner;
  const totalVaga = totals ? fmt(totals.totals.totalVagaPotrosnja) : spinner;
  const totalPos = totals ? fmt(totals.totals.totalPosPotrosnja) : spinner;

  return (
    <div className="mt-6">
      {/* ===== UPOZORENJE: moguca zaboravljena dopuna ===== */}
      {suspiciousItems.length > 0 && (
        <div className="mb-4 rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 text-sm text-amber-200">
          <div className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle size={16} className="shrink-0 text-amber-300" />
            Proveri da li su dodate nove količine
          </div>
          <div className="mt-1 text-xs text-amber-300">
            Velika negativna potrošnja za:{" "}
            <span className="font-semibold">
              {suspiciousItems.map((x) => x.nazivPiva).join(", ")}
            </span>
            . Ako je stigla nova roba, dodaj je kroz „Dodaj količine".
          </div>
        </div>
      )}

      {/* ===== MOBILE (kartice) ===== */}
      <div className="md:hidden space-y-3">
        {visibleItems.map((x) => {
          const isKesa = x.tipMerenja === "kesa";
          const shortageVal = Number(shortageByBeerId.get(x.idPiva) ?? 0);
          const taps = tapsOf(x);

          return (
            <div
              key={x.idPiva}
              className="relative rounded-xl border border-white/10 bg-white/5 p-3"
            >
              {hasAdded(x) && (
                <span
                  className="absolute top-1 left-2 text-[11px] leading-none font-semibold text-green-400"
                  title="Dopuna dodata tog dana"
                >
                  {addedText(x)}
                </span>
              )}

              <div
                className={`flex items-start justify-between mb-2 gap-3 ${
                  hasAdded(x) ? "pt-3" : ""
                }`}
              >
                <div className="text-sm font-semibold flex items-center gap-2">
                  <span>{x.nazivPiva}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide ${
                      isKesa
                        ? "bg-orange-500/20 text-orange-300"
                        : "bg-blue-500/20 text-blue-300"
                    }`}
                  >
                    {isKesa ? "BROJAČ" : "VAGA"}
                  </span>
                  {isSuspicious(x) && (
                    <span className="text-amber-300" title={warningHint}>
                      ⚠
                    </span>
                  )}
                </div>

                <div className="text-right">
                  <div
                    className={`text-sm font-semibold ${
                      x.odstupanje === 0
                        ? "text-yellow-400"
                        : x.odstupanje < 0
                          ? "text-red-400"
                          : "text-green-400"
                    }`}
                  >
                    Odst: {Number(x.odstupanje).toFixed(2)}
                  </div>

                  <div
                    className={`text-xs font-semibold ${shortageClass(
                      shortageVal,
                    )}`}
                  >
                    Od popisa: {shortageText(shortageVal)}
                  </div>
                </div>
              </div>

              {isSuspicious(x) && (
                <div className="mb-2 text-xs text-amber-300">{warningHint}</div>
              )}

              <div className="grid grid-cols-2 gap-2 text-sm tabular-nums">
                <div className="rounded-lg bg-white/5 p-2">
                  <div className="text-xs text-gray-400">
                    {isKesa ? "BROJAČ start" : "Vaga start"}
                  </div>
                  <div className="font-medium">
                    {Number(x.vagaStart).toFixed(2)}
                  </div>
                  {tapLines(taps, (t) => fmtTap(t.start))}
                </div>

                <div className="rounded-lg bg-white/5 p-2">
                  <div className="text-xs text-gray-400">
                    {isKesa ? "BROJAČ end" : "Vaga end"}
                  </div>
                  <div className="font-medium">
                    {Number(x.vagaEnd).toFixed(2)}
                  </div>
                  {tapLines(taps, (t) => fmtTap(t.end))}
                </div>

                <div className="rounded-lg bg-white/5 p-2">
                  <div className="text-xs text-gray-400">
                    {isKesa ? "BROJAČ potrošnja" : "Vaga potrošnja"}
                  </div>
                  <div className="font-semibold">
                    {Number(x.vagaPotrosnja).toFixed(2)}
                  </div>
                  {tapLines(taps, tapPot)}
                </div>

                <div className="rounded-lg bg-white/5 p-2">
                  <div className="text-xs text-gray-400">POS potrošnja</div>
                  <div className="font-semibold">
                    {Number(x.posPotrosnja).toFixed(2)}
                  </div>
                </div>

                <div className="rounded-lg bg-white/5 p-2">
                  <div className="text-xs text-gray-400">POS start</div>
                  <div className="font-medium">
                    {Number(x.posStart).toFixed(2)}
                  </div>
                </div>

                <div className="rounded-lg bg-white/5 p-2">
                  <div className="text-xs text-gray-400">POS end</div>
                  <div className="font-medium">
                    {Number(x.posEnd).toFixed(2)}
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {/* ===== MOBILE TOTALS ===== */}
        <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-300">
              UKUPNA DNEVNA POTROŠNJA
            </h3>
            <span className="text-xs text-gray-400">
              Nalog: {totals?.totals?.idNaloga ?? "—"}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="rounded-lg bg-white/5 p-3">
              <div className="text-xs text-gray-400 mb-1">Ukupno VAGA</div>
              <div className="text-lg font-semibold text-blue-300">
                {totalVaga}
              </div>
            </div>

            <div className="rounded-lg bg-white/5 p-3">
              <div className="text-xs text-gray-400 mb-1">Ukupno POS</div>
              <div className="text-lg font-semibold text-green-300">
                {totalPos}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-300">
              OD POSLEDNJEG POPISA
            </h3>
            <span className="text-xs text-gray-400">Period: {invPeriod}</span>
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="rounded-lg bg-white/5 p-3">
              <div className="text-xs text-gray-400 mb-1">Ukupno VAGA</div>
              <div className="text-lg font-semibold text-blue-300">
                {invVaga}
              </div>
            </div>

            <div className="rounded-lg bg-white/5 p-3">
              <div className="text-xs text-gray-400 mb-1">Ukupno POS</div>
              <div className="text-lg font-semibold text-green-300">
                {invPos}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ===== DESKTOP / TABLET (tabela) ===== */}
      <div className="hidden md:block mt-4 overflow-hidden rounded-xl border border-white/10">
        <table className="w-full border-collapse text-sm text-gray-200 tabular-nums">
          <thead className="bg-white/5">
            <tr>
              <th className="px-3 py-2 text-left">Pivo</th>
              <th className="px-3 py-2 text-right">Start</th>
              <th className="px-3 py-2 text-right">End</th>
              <th className="px-3 py-2 text-right">Pot.</th>
              <th className="px-3 py-2 text-right">POS start</th>
              <th className="px-3 py-2 text-right">POS end</th>
              <th className="px-3 py-2 text-right">POS pot.</th>
              <th className="px-3 py-2 text-right">Odst.</th>
              <th className="px-3 py-2 text-right">Od popisa</th>
            </tr>
          </thead>

          <tbody>
            {visibleItems.map((x) => {
              const shortageVal = Number(shortageByBeerId.get(x.idPiva) ?? 0);
              const taps = tapsOf(x);

              return (
                <tr
                  key={x.idPiva}
                  className="border-t border-white/10 hover:bg-white/5 transition"
                >
                  <td className="relative px-3 py-2 align-top">
                    {hasAdded(x) && (
                      <span
                        className="absolute top-0.5 left-1 text-[11px] leading-none font-semibold text-green-400"
                        title="Dopuna dodata tog dana"
                      >
                        {addedText(x)}
                      </span>
                    )}
                    <div className="text-xs">&nbsp;</div>
                    <div className="font-medium">
                      {x.nazivPiva}
                      {isSuspicious(x) && (
                        <span
                          className="ml-2 text-amber-300 cursor-help"
                          title={warningHint}
                        >
                          ⚠
                        </span>
                      )}
                    </div>
                    {taps.map((t) => (
                      <div key={t.tocilica} className="text-gray-400">
                        Točilica {t.tocilica}
                      </div>
                    ))}
                  </td>

                  <td className="px-3 py-2 align-top text-right">
                    <div className="text-xs text-gray-400">
                      {x.tipMerenja == "kesa" ? "BROJAČ start" : "Vaga start"}
                    </div>
                    <div className="font-medium">
                      {Number(x.vagaStart).toFixed(2)}
                    </div>
                    {tapValues(taps, (t) => fmtTap(t.start))}
                  </td>

                  <td className="px-3 py-2 align-top text-right">
                    <div className="text-xs text-gray-400">
                      {x.tipMerenja == "kesa" ? "BROJAČ end" : "Vaga end"}
                    </div>
                    <div className="font-medium">
                      {Number(x.vagaEnd).toFixed(2)}
                    </div>
                    {tapValues(taps, (t) => fmtTap(t.end))}
                  </td>

                  <td className="px-3 py-2 align-top text-right">
                    <div className="text-xs text-gray-400">
                      {x.tipMerenja === "kesa" ? "BROJAČ pot." : "Vaga pot."}
                    </div>
                    <div className="font-semibold">
                      {Number(x.vagaPotrosnja).toFixed(2)}
                    </div>
                    {tapValues(taps, tapPot, "font-semibold")}
                  </td>

                  <td className="px-3 py-2 align-top text-right">
                    <div className="text-xs text-gray-400">Pos start</div>
                    <div className="font-semibold">
                      {Number(x.posStart).toFixed(2)}
                    </div>
                  </td>

                  <td className="px-3 py-2 align-top text-right">
                    <div className="text-xs text-gray-400">Pos end</div>
                    <div className="font-semibold">
                      {Number(x.posEnd).toFixed(2)}
                    </div>
                  </td>

                  <td className="px-3 py-2 align-top text-right">
                    <div className="text-xs text-gray-400">Pos pot.</div>
                    <div className="font-semibold">
                      {Number(x.posPotrosnja).toFixed(2)}
                    </div>
                  </td>

                  <td
                    className={`px-3 py-2 align-top text-right font-semibold ${
                      x.odstupanje === 0
                        ? "text-yellow-400"
                        : x.odstupanje < 0
                          ? "text-red-400"
                          : "text-green-400"
                    }`}
                  >
                    {Number(x.odstupanje).toFixed(2)}
                  </td>

                  <td
                    className={`px-3 py-2 align-top text-right font-semibold ${shortageClass(
                      shortageVal,
                    )}`}
                  >
                    {shortageText(shortageVal)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* ===== DESKTOP TOTALS ===== */}
        <div className="border-t border-white/10 bg-white/5 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-300">
              UKUPNA POTROŠNJA
            </h3>
            <span className="text-xs text-gray-400">
              Nalog: {totals?.totals?.idNaloga ?? "—"}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="rounded-lg bg-white/5 p-3">
              <div className="text-xs text-gray-400 mb-1">Ukupno VAGA</div>
              <div className="text-lg font-semibold text-blue-300">
                {totalVaga}
              </div>
            </div>

            <div className="rounded-lg bg-white/5 p-3">
              <div className="text-xs text-gray-400 mb-1">Ukupno POS</div>
              <div className="text-lg font-semibold text-green-300">
                {totalPos}
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10 bg-white/5 p-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-gray-300">
              OD POSLEDNJEG POPISA
            </h3>
            <span className="text-xs text-gray-400">Period: {invPeriod}</span>
          </div>

          <div className="grid grid-cols-4 gap-4 text-sm">
            {/* VAGA */}
            <div className="col-span-2 rounded-lg bg-white/5 p-4">
              <div className="text-xs uppercase tracking-wide text-gray-400 mb-1">
                Ukupno VAGA
              </div>
              <div className="text-2xl font-semibold text-blue-300">
                {invVaga}
              </div>
            </div>

            {/* POS */}
            <div className="col-span-2 rounded-lg bg-white/5 p-4">
              <div className="text-xs uppercase tracking-wide text-gray-400 mb-1">
                Ukupno POS
              </div>
              <div className="text-2xl font-semibold text-green-300">
                {invPos}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ReportDetails;
