import { useCallback, useEffect, useState } from "react";
import { CircleAlert, Image as ImageIcon, Loader2, Pencil, RotateCcw, Save, X } from "lucide-react";
import { getReadings, updateReading } from "../api/readingsApi";
import { cachedBeers, cachedReadings, loadBeers, loadReadingImage, readyReadingImage, storeReadings } from "../api/readingsCache";
import { btn } from "./ui/buttons";
import ReadingImageModal from "./ReadingImageModal";
import { formatReadingValue, isEdited, parseReadingValue } from "../utils/readingValue";
import { readingsOverview } from "../utils/readingsOverview";

// Ocitavanja konobara za jedan dan (task 037): lista piva kao u dnevnom unosu, sa onim sto su
// konobari poslali i sta jos fali. Koristi se na stranici "Ocitavanja" (sa ispravkom) i u
// dnevnom unosu, "Unos dnevnog stanja (skener)" (samo prikaz, sa slikama).
//   date: "YYYY-MM-DD"; editable: admin moze da ispravi; thumbnails: mala slika u svakom redu
//   header: sadrzaj iznad "Poslato x / y" (npr. naziv dana i stanje naloga)

function timeBelgrade(iso) {
  return new Date(iso).toLocaleTimeString("sr-Latn-RS", { timeZone: "Europe/Belgrade", hour: "2-digit", minute: "2-digit" });
}

// "24.12. 11:07": vreme slanja (moze biti i sledeci dan, posle ponoci)
function sentAt(iso) {
  const date = new Date(iso).toLocaleDateString("sr-Latn-RS", { timeZone: "Europe/Belgrade", day: "2-digit", month: "2-digit" });
  return `${date} ${timeBelgrade(iso)}`;
}

// Kafa u gramima bez decimala ("1605"), prosuto u litrima sa jednom ("2,5"), ostalo sa dve ("40,15")
function fmtValue(row, v) {
  if (v == null) return "";
  if (row.kind === "kafa") return String(Math.round(v));
  if (row.kind === "prosuto") return v.toFixed(1).replace(".", ",");
  return formatReadingValue(v);
}

const KIND_LABEL = { brojac: "BROJAČ", kafa: "KAFA (g)", prosuto: "LITRI", vaga: "VAGA" };

function rowTitle(row) {
  return row.tapCount > 1 ? `${row.name} · T${row.tap}` : row.name;
}

// Mala slika u redu; klik otvara veliku. Dok stize: pulsirajuci kvadrat, pa se slika blago pojavi.
function ReadingThumb({ readingId, alt, onOpen }) {
  const [url, setUrl] = useState(() => readyReadingImage(readingId));
  const [shown, setShown] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (url) return;
    let alive = true;
    loadReadingImage(readingId)
      .then((u) => alive && setUrl(u))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [readingId, url]);

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Slika: ${alt}`}
      title="Otvori sliku"
      className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-black/30 transition hover:border-[#FACC15]/60"
    >
      {!shown && !failed ? <span className="absolute inset-0 animate-pulse bg-white/10" aria-hidden="true" /> : null}
      {failed ? <ImageIcon size={18} className="text-white/30" /> : null}
      {url ? (
        <img
          src={url}
          alt={alt}
          onLoad={() => setShown(true)}
          className={"h-full w-full object-cover transition-opacity duration-300 " + (shown ? "opacity-100" : "opacity-0")}
        />
      ) : null}
    </button>
  );
}

// Siv red iste visine kao pravi, dok se podaci ucitavaju
function SkeletonRow({ thumbnails }) {
  return (
    <li className="flex items-center gap-3 px-4 py-3" aria-hidden="true">
      {thumbnails ? <div className="h-14 w-14 shrink-0 animate-pulse rounded-lg bg-white/10" /> : null}
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex items-center gap-2">
          <div className="h-3.5 w-32 animate-pulse rounded bg-white/10" />
          <div className="h-3.5 w-12 animate-pulse rounded bg-white/5" />
        </div>
        <div className="h-2.5 w-24 animate-pulse rounded bg-white/5" />
      </div>
      <div className="h-4 w-14 shrink-0 animate-pulse rounded bg-white/10" />
      {!thumbnails ? <div className="h-8 w-[34px] shrink-0 animate-pulse rounded-xl bg-white/5" /> : null}
    </li>
  );
}

function ReadingRow({ row, editable, thumbnails, onSaved, onImage }) {
  const r = row.reading;
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const current = r ? (r.adminVrednost ?? r.vrednost) : null;
  const parsed = parseReadingValue(value);
  const changed = parsed != null && isEdited(current, parsed);
  const scannerDiffers = r && r.prepoznato != null && isEdited(r.prepoznato, r.vrednost);

  function startEdit() {
    setValue(fmtValue(row, current));
    setError("");
    setEditing(true);
  }

  async function save(adminVrednost) {
    setSaving(true);
    setError("");
    try {
      onSaved(await updateReading(r.id, adminVrednost));
      setEditing(false);
    } catch {
      setError("Čuvanje nije uspelo.");
    } finally {
      setSaving(false);
    }
  }

  const spacer = <span className={thumbnails ? "inline-block w-14 shrink-0" : "inline-block w-[34px]"} />;

  return (
    <li className={"px-4 py-3 " + (r ? "" : "opacity-60")}>
      <div className="flex items-center gap-3">
        {thumbnails ? (r && r.imaSliku ? <ReadingThumb readingId={r.id} alt={rowTitle(row)} onOpen={() => onImage(row)} /> : spacer) : null}

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-semibold text-white">{row.name}</span>
            {row.tapCount > 1 ? <span className="shrink-0 text-xs text-white/50">T{row.tap}</span> : null}
            <span
              className={
                "shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium " +
                (row.kind === "brojac" ? "bg-blue-500/15 text-blue-300" : "bg-white/10 text-white/60")
              }
            >
              {KIND_LABEL[row.kind] || "VAGA"}
            </span>
            {row.extra ? <span className="shrink-0 text-[10px] text-amber-200">nije u listi</span> : null}
          </div>
          {r ? (
            <div className="mt-0.5 truncate text-[11px] text-white/45">
              {sentAt(r.createdAt)} · {r.username || "—"}
              {scannerDiffers ? <span className="text-amber-200"> · skener: {fmtValue(row, r.prepoznato)}</span> : null}
              {r.adminVrednost != null ? (
                <span className="text-[#FACC15]">
                  {" "}
                  · ispravio {r.adminUsername || "admin"} (konobar: {fmtValue(row, r.vrednost)})
                </span>
              ) : null}
            </div>
          ) : (
            <div className="mt-0.5 text-[11px] text-white/45">nije poslato</div>
          )}
        </div>

        <div className={"shrink-0 text-right font-mono text-base " + (r && r.adminVrednost != null ? "text-[#FACC15]" : "text-white")}>
          {r ? fmtValue(row, current) : "—"}
        </div>

        {!thumbnails || editable ? (
          <div className="flex shrink-0 items-center gap-1">
            {!thumbnails ? (
              r && r.imaSliku ? (
                <button type="button" className={btn("secondary", "sm")} onClick={() => onImage(row)} onPointerEnter={() => loadReadingImage(r.id).catch(() => {})} aria-label="Slika" title="Slika">
                  <ImageIcon size={16} />
                </button>
              ) : (
                spacer
              )
            ) : null}
            {editable ? (
              r ? (
                <button
                  type="button"
                  className={btn("secondary", "sm") + " w-[88px]"}
                  onClick={() => (editing ? setEditing(false) : startEdit())}
                  title={editing ? "Otkaži izmenu" : "Izmeni vrednost"}
                >
                  {editing ? <X size={14} /> : <Pencil size={14} className="text-yellow-300" />}
                  {editing ? "Otkaži" : "Izmeni"}
                </button>
              ) : (
                <span className="inline-block w-[88px]" />
              )
            ) : null}
          </div>
        ) : null}
      </div>

      {editing ? (
        <div className="mt-2 flex items-center gap-2">
          <input
            type="text"
            inputMode="decimal"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && changed && !saving) save(parsed);
              if (e.key === "Escape") {
                // otkazi samo izmenu; modal ispod proverava e.defaultPrevented i ostaje otvoren
                e.preventDefault();
                setEditing(false);
              }
            }}
            aria-label="Ispravljena vrednost"
            autoFocus
            className={
              "min-w-0 flex-1 rounded-xl border bg-black/30 px-3 py-2 text-right font-mono text-lg text-white outline-none focus:border-[#FACC15] " +
              (value && parsed == null ? "border-red-500/60" : "border-white/10")
            }
          />
          <button type="button" className={btn("primary", "md")} onClick={() => save(parsed)} disabled={!changed || saving}>
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            Sačuvaj
          </button>
          {r.adminVrednost != null ? (
            <button type="button" className={btn("secondary", "md")} onClick={() => save(null)} disabled={saving} title="Vrati na vrednost konobara">
              <RotateCcw size={16} />
            </button>
          ) : null}
        </div>
      ) : null}
      {error ? <p className="mt-2 text-sm text-red-300">{error}</p> : null}
    </li>
  );
}

//   footer: ({ rows, sent, total }) => sadrzaj ispod liste, kad su podaci za taj dan ucitani (task 042)
export default function ReadingsDayList({ date, editable = false, thumbnails = false, header = null, footer = null }) {
  const [beers, setBeers] = useState(() => cachedBeers());
  // poslednje preuzeto: { date, readings }. Za drugi dan stara lista ostaje (izbledi) dok stize nova.
  const [data, setData] = useState(() => (cachedReadings(date) ? { date, readings: cachedReadings(date) } : null));
  const [error, setError] = useState("");
  const [imageRow, setImageRow] = useState(null);
  const closeImage = useCallback(() => setImageRow(null), []);
  // traka "Poslato" krece od 0 i posle prvog crtanja se popuni (i kad su podaci vec u memoriji)
  const [barOn, setBarOn] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setBarOn(true));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    if (beers) return;
    loadBeers()
      .then(setBeers)
      .catch(() => setError("Lista piva ne može da se učita."));
  }, [beers]);

  // ocitavanja dana se uvek osveze u pozadini (konobari salju i dalje)
  useEffect(() => {
    if (!date) return;
    let alive = true;
    getReadings(date)
      .then((list) => {
        storeReadings(date, list);
        if (!alive) return;
        setData({ date, readings: list });
        setError("");
      })
      .catch(() => alive && setError("Očitavanja ne mogu da se učitaju."));
    return () => {
      alive = false;
    };
  }, [date]);

  const fresh = data && data.date === date;
  const remembered = !fresh ? cachedReadings(date) : null;
  const shownReadings = fresh ? data.readings : remembered || (data ? data.readings : null);
  const stale = !fresh && !remembered && !!data; // stara lista drugog dana
  const refreshing = !fresh; // preuzimanje u toku (ili ceka)
  const ready = !!beers && shownReadings != null;
  const listDate = fresh || remembered ? date : data ? data.date : date;
  const { rows, sent, total } = readingsOverview(beers || [], ready && !stale ? shownReadings : []);
  const skeletonCount = beers ? Math.max(rows.length, 1) : 8;
  const pct = barOn && ready && !stale && total ?Math.round((sent / total) * 100) : 0;

  function onSaved(u) {
    setData((prev) => {
      if (!prev) return prev;
      const readings = prev.readings.map((x) => (x.id === u.id ? u : x));
      storeReadings(prev.date, readings);
      return { ...prev, readings };
    });
  }

  return (
    <div className="space-y-4" aria-busy={refreshing}>
      <div className="rounded-2xl border border-white/10 bg-[#2A2F36] px-4 py-3">
        {header}
        <div className={"flex items-center justify-between text-xs text-white/60 " + (header ? "mt-2" : "")}>
          <span className="flex items-center gap-1.5">
            Poslato
            {refreshing && ready ? <Loader2 size={12} className="animate-spin text-white/40" aria-label="Osvežavam" /> : null}
          </span>
          {ready && !stale ? (
            <span className="font-mono text-white">
              {sent} / {total}
            </span>
          ) : (
            <span className="h-3 w-10 animate-pulse rounded bg-white/10" />
          )}
        </div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div
            className={"h-full rounded-full transition-[width] duration-700 ease-out " + (sent === total && total ? "bg-emerald-400" : "bg-[#FACC15]")}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {error ? (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-sm text-red-300">
          <CircleAlert size={18} />
          {error}
        </div>
      ) : null}

      {!ready ? (
        error ? null : (
          <ul className="divide-y divide-white/5 overflow-hidden rounded-2xl border border-white/10 bg-[#2A2F36]">
            {Array.from({ length: skeletonCount }, (_, i) => (
              <SkeletonRow key={i} thumbnails={thumbnails} />
            ))}
          </ul>
        )
      ) : (
        <ul
          key={listDate}
          className={
            "list-fade-in divide-y divide-white/5 overflow-hidden rounded-2xl border border-white/10 bg-[#2A2F36] text-left shadow-xl shadow-black/20 transition-opacity duration-200 " +
            (stale ? "pointer-events-none opacity-40" : "opacity-100")
          }
        >
          {(stale ? readingsOverview(beers, shownReadings).rows : rows).map((row) => (
            <ReadingRow
              key={`${listDate}-${row.key}`}
              row={row}
              editable={editable}
              thumbnails={thumbnails}
              onImage={setImageRow}
              onSaved={onSaved}
            />
          ))}
        </ul>
      )}

      {footer && ready && !stale ? footer({ rows, sent, total }) : null}

      {imageRow ? (
        <ReadingImageModal
          key={imageRow.reading.id}
          readingId={imageRow.reading.id}
          title={rowTitle(imageRow)}
          subtitle={`${fmtValue(imageRow, imageRow.reading.adminVrednost ?? imageRow.reading.vrednost)} · poslato ${sentAt(imageRow.reading.createdAt)} · ${imageRow.reading.username || "—"}`}
          onClose={closeImage}
        />
      ) : null}
    </div>
  );
}
