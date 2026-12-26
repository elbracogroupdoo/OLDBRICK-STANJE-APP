import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ImageOff, X } from "lucide-react";
import { loadReadingImage, readyReadingImage } from "../api/readingsCache";
import { closeBtn } from "./ui/buttons";
import { modalBackdrop } from "./ui/modal";
import { containedRect, zoomAt } from "../utils/imageZoom";

// Slika ocitavanja konobara preko cele stranice (task 037/038). Zatvara se na X, ESC ili klik pored.
// Ako je slika vec preuzeta (mala slika u redu), prikazuje se odmah; inace pulsirajuca povrsina,
// pa se slika blago pojavi. Roditelj daje key={readingId}.
// Task 044: dupli klik uvecava sliku oko kliknute tacke (pomera se scroll-om), ponovni dupli klik vraca.
export default function ReadingImageModal({ readingId, title, subtitle, onClose }) {
  const [url, setUrl] = useState(() => readyReadingImage(readingId));
  const [shown, setShown] = useState(false);
  const [error, setError] = useState("");
  const [zoom, setZoom] = useState(null); // { width, height, scrollLeft, scrollTop, viewHeight }
  const view = useRef(null);

  useEffect(() => {
    if (url) return;
    let alive = true;
    loadReadingImage(readingId)
      .then((u) => alive && setUrl(u))
      .catch(() => alive && setError("Slika nije dostupna (čuva se 14 dana)."));
    return () => {
      alive = false;
    };
  }, [readingId, url]);

  // ESC zatvara samo sliku: hvata se pre ostalih (capture) i oznacava kao obradjen, pa modal ispod
  // (npr. "Unos dnevnog stanja (skener)") proverava e.defaultPrevented i ostaje otvoren.
  useEffect(() => {
    function onKey(e) {
      if (e.key !== "Escape") return;
      e.preventDefault();
      onClose();
    }
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  useLayoutEffect(() => {
    if (zoom && view.current) view.current.scrollTo(zoom.scrollLeft, zoom.scrollTop);
  }, [zoom]);

  function toggleZoom(e) {
    if (zoom) return setZoom(null);
    const img = e.currentTarget;
    const content = containedRect(img.getBoundingClientRect(), img.naturalWidth, img.naturalHeight);
    const box = view.current.getBoundingClientRect();
    setZoom({ ...zoomAt(content, e.clientX, e.clientY, box), viewHeight: box.height });
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3" role="dialog" aria-modal="true" aria-label={title}>
      <div className={modalBackdrop + " bg-black/80"} onClick={onClose} />
      <div className="list-fade-in relative z-10 flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#20242B] shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
          <div className="min-w-0 text-left">
            <h2 className="truncate text-base font-semibold text-white">{title}</h2>
            {subtitle ? <div className="truncate text-xs text-white/50">{subtitle}</div> : null}
            {url && !error ? (
              <div className="text-[11px] text-white/40">{zoom ? "Dupli klik: smanji" : "Dupli klik: uvećaj"}</div>
            ) : null}
          </div>
          <button type="button" onClick={onClose} className={closeBtn} aria-label="Zatvori" autoFocus>
            <X size={20} />
          </button>
        </div>
        <div
          ref={view}
          className={"relative overflow-auto bg-black/40 " + (zoom ? "block" : "flex items-center justify-center")}
          style={zoom ? { height: zoom.viewHeight } : undefined}
        >
          {error ? (
            <div className="flex aspect-[4/3] max-h-[80dvh] w-full flex-col items-center justify-center gap-2 text-sm text-white/50">
              <ImageOff size={28} />
              {error}
            </div>
          ) : (
            <>
              {!shown ? <div className="absolute inset-0 animate-pulse bg-white/5" aria-hidden="true" /> : null}
              {url ? (
                <img
                  src={url}
                  alt={title}
                  onLoad={() => setShown(true)}
                  onDoubleClick={toggleZoom}
                  draggable={false}
                  style={zoom ? { width: zoom.width, height: zoom.height, maxWidth: "none", maxHeight: "none" } : undefined}
                  className={
                    "select-none transition-opacity duration-300 " +
                    (zoom ? "mx-auto block cursor-zoom-out " : "max-h-[80dvh] w-full cursor-zoom-in object-contain ") +
                    (shown ? "opacity-100" : "opacity-0")
                  }
                />
              ) : (
                <div className="aspect-[4/3] max-h-[80dvh] w-full" />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
