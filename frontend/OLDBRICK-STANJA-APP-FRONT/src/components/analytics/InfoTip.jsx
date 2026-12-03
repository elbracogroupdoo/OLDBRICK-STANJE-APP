import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

// Objasnjenje uz element: na desktopu se prikazuje kad se predje misem (ili fokusira tastaturom),
// na telefonu klikom/dodirom (ponovni dodir ili dodir van objasnjenja ga zatvara).
// `trigger` je sadrzaj dugmeta, `children` je tekst objasnjenja.
function InfoTip({ trigger, title, children, className = "", label }) {
  const id = useId();
  const buttonRef = useRef(null);
  const popRef = useRef(null);
  const pointerType = useRef("mouse");
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);

  const place = useCallback(() => {
    const el = buttonRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const width = Math.min(300, window.innerWidth - 24);
    const left = Math.max(12, Math.min(r.right - width, window.innerWidth - width - 12));
    setPos({ left, top: r.bottom + 8, width });
  }, []);

  const show = useCallback(() => {
    place();
    setOpen(true);
  }, [place]);

  // Zatvaranje: Esc, dodir/klik van objasnjenja, skrol, promena velicine
  useEffect(() => {
    if (!open) return undefined;

    const close = () => setOpen(false);
    const onKey = (e) => {
      if (e.key === "Escape") close();
    };
    const onPointerDown = (e) => {
      if (buttonRef.current?.contains(e.target) || popRef.current?.contains(e.target)) return;
      close();
    };

    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-describedby={open ? id : undefined}
        aria-expanded={open}
        className={`cursor-help ${className}`}
        onPointerEnter={(e) => {
          pointerType.current = e.pointerType;
          if (e.pointerType === "mouse") show();
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") setOpen(false);
        }}
        onFocus={(e) => {
          if (e.target.matches(":focus-visible")) show();
        }}
        onBlur={() => setOpen(false)}
        onClick={() => {
          // mis: objasnjenje je vec otvoreno prelaskom; dodir/tastatura: prebacivanje
          if (pointerType.current === "mouse") show();
          else if (open) setOpen(false);
          else show();
        }}
        onPointerDown={(e) => {
          pointerType.current = e.pointerType;
        }}
      >
        {trigger}
      </button>

      {open &&
        pos &&
        createPortal(
          <div
            ref={popRef}
            id={id}
            role="tooltip"
            style={{ position: "fixed", left: pos.left, top: pos.top, width: pos.width }}
            className="z-[70] rounded-xl bg-[#2A2F36] p-3 text-left text-xs leading-relaxed text-white shadow-2xl ring-1 ring-white/15"
          >
            {title && <div className="mb-1 text-sm font-semibold">{title}</div>}
            <div className="space-y-1.5 text-white/80">{children}</div>
          </div>,
          document.body,
        )}
    </>
  );
}

export default InfoTip;
