import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { btn } from "./buttons";
import { modalBackdrop, modalPanel } from "./modal";

// Prozor za potvrdu (task 026), umesto window.confirm.
// variant "danger": brisanje (crveno, centrirano).
// variant "warning": upozorenje pri cuvanju (zuto, tekst levo, sire).
// onConfirm moze biti async; dok traje, dugmad su iskljucena (busy).
// Greska se prikazuje u samom prozoru, koji tada ostaje otvoren.
export default function ConfirmModal({
  open,
  variant = "danger",
  title,
  message,
  details,
  confirmLabel = "Obriši",
  cancelLabel = "Otkaži",
  busyLabel = "Brišem…",
  busy = false,
  error = "",
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(e) {
      if (e.key === "Escape" && !busy) onCancel?.();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  const warning = variant === "warning";

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div className={modalBackdrop} onClick={() => !busy && onCancel?.()} />

      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className={`${modalPanel} ${
          warning ? "max-h-[85dvh] max-w-md overflow-y-auto" : "max-w-sm text-center"
        }`}
      >
        <div
          className={`mb-4 flex h-12 w-12 items-center justify-center rounded-full ${
            warning
              ? "bg-amber-400/15 text-amber-300"
              : "mx-auto bg-red-500/15 text-red-400"
          }`}
        >
          <AlertTriangle size={24} />
        </div>

        <h2 id="confirm-title" className="text-lg font-semibold text-white">
          {title}
        </h2>

        {message ? (
          <div className="mt-2 whitespace-pre-line text-sm text-white/80">
            {message}
          </div>
        ) : null}

        {details ? (
          <div className="mt-3 whitespace-pre-line text-xs text-white/50">
            {details}
          </div>
        ) : null}

        {error ? (
          <div className="mt-4 rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {error}
          </div>
        ) : null}

        <div className="mt-6 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className={btn("secondary")}
            autoFocus
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={btn(warning ? "primary" : "danger")}
          >
            {busy ? busyLabel : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
