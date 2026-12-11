import { useEffect, useRef, useState } from "react";
import { saveRingProgress } from "../../utils/ringProgress";

// Prozor dok se cuva dnevno stanje (task 027).
// Zeleni krug se puni od 12h u smeru kazaljke, sporije i ravnomerno (saveRingProgress),
// a kad cuvanje uspe iscrta se kvacica koja kratko pulsira, pa prozor sam nestane.
// status: "running" (ceka se server) | "done" (uspelo). Kod greske roditelj gasi prozor.

const R = 34;
const C = 2 * Math.PI * R;
const HOLD_MS = 1200; // koliko se kvacica vidi (jedan puls) pre nego sto prozor nestane

export default function SaveProgress({ status, runningText, doneText, onFinished }) {
  const [progress, setProgress] = useState(0);
  const [showCheck, setShowCheck] = useState(false);
  const startRef = useRef(0);
  const doneAtRef = useRef(null);
  const finishedRef = useRef(onFinished);

  useEffect(() => {
    finishedRef.current = onFinished;
  }, [onFinished]);

  useEffect(() => {
    startRef.current = performance.now();
    let raf;
    let hold;
    const tick = () => {
      const r = saveRingProgress(performance.now() - startRef.current, doneAtRef.current);
      setProgress(r.progress);
      if (r.finished) {
        setShowCheck(true);
        hold = setTimeout(() => finishedRef.current?.(), HOLD_MS);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(hold);
    };
  }, []);

  // Odgovor stigao: od sada se krug dopunjava do 100%
  useEffect(() => {
    if (status !== "running" && doneAtRef.current == null) {
      doneAtRef.current = performance.now() - startRef.current;
    }
  }, [status]);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />

      <div
        role="status"
        aria-live="polite"
        className="relative z-10 flex w-[80%] max-w-xs flex-col items-center rounded-2xl border border-white/10 bg-[#20242B] px-6 py-7 shadow-2xl"
      >
        <div className={`relative h-24 w-24 ${showCheck ? "save-pulse" : ""}`}>
          <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
            <circle cx="40" cy="40" r={R} fill="none" strokeWidth="5" className="stroke-white/10" />
            <circle
              cx="40"
              cy="40"
              r={R}
              fill={showCheck ? "rgba(34,197,94,0.15)" : "none"}
              stroke="#22c55e"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - progress / 100)}
              transform="rotate(-90 40 40)"
              style={{ transition: "fill 0.3s" }}
            />
            {showCheck ? (
              <path
                d="M26 41 l9 9 l19 -20"
                fill="none"
                stroke="#22c55e"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="save-check"
              />
            ) : null}
          </svg>
        </div>

        <div className="mt-4 text-base font-semibold text-white">
          {showCheck ? doneText : runningText}
        </div>
        {!showCheck ? (
          <div className="mt-1 tabular-nums text-xs text-white/50">
            {Math.round(progress)}%
          </div>
        ) : null}
      </div>
    </div>
  );
}
