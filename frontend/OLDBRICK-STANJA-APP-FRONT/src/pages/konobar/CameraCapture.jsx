import { useEffect, useRef, useState } from "react";
import { CircleAlert, X } from "lucide-react";
import { btn, closeBtn } from "../../components/ui/buttons";
import { containRect, fitSize, guideToVideoRect } from "../../utils/imagePrep";
import { SINGLE_GUIDE } from "../../utils/camera";
import { diag, diagImage } from "../../utils/scanDiag";

const MAX_SIDE = 1600; // isto kao u skeneru; veca slika samo trosi memoriju telefona

function stopStream(stream) {
  if (stream) stream.getTracks().forEach((t) => t.stop());
}

// Kamera u samoj stranici (task 032). Aplikacija kamere na telefonu gasi/ponovo ucitava stranicu
// u browseru, pa se slika izgubi; ovde browser ne napusta stranicu.
// Radi samo u sigurnom kontekstu (HTTPS ili localhost) — vidi utils/camera.js.

function cameraErrorText(err) {
  const name = err && err.name;
  if (name === "NotAllowedError" || name === "SecurityError")
    return "Pristup kameri nije dozvoljen. Dozvolite kameru za ovaj sajt u podešavanjima browsera.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "Kamera nije pronađena.";
  if (name === "NotReadableError") return "Kameru trenutno koristi druga aplikacija.";
  return "Kamera ne može da se pokrene.";
}

// Deo kadra (crop u pikselima kamere) -> JPEG File
function cropToFile(video, crop, name) {
  const { width, height } = fitSize(crop.width, crop.height, MAX_SIDE);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d").drawImage(video, crop.x, crop.y, crop.width, crop.height, 0, 0, width, height);
  return new Promise((resolve) =>
    canvas.toBlob(
      (blob) => {
        canvas.width = canvas.height = 0;
        resolve(blob ? new File([blob], name + ".jpg", { type: "image/jpeg" }) : null);
      },
      "image/jpeg",
      0.9,
    ),
  );
}

// onCapture({ [guide.id]: File }) — po jedan isecak za svaki okvir
function CameraCapture({ guides = SINGLE_GUIDE, hint = "Broj neka popuni žuti okvir", onCapture, onClose }) {
  const videoRef = useRef(null);
  const guideRefs = useRef({});
  const streamRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [taking, setTaking] = useState(false);
  // gde je slika kamere na ekranu (object-contain ostavlja crne trake), da okviri budu na slici
  const [frame, setFrame] = useState(null);

  useEffect(() => {
    let cancelled = false;
    diag("camera-open", { guides: guides.map((g) => g.id) });
    navigator.mediaDevices
      .getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 960 } },
      })
      .then((stream) => {
        if (cancelled) {
          stopStream(stream);
          return;
        }
        const track = stream.getVideoTracks()[0];
        const s = track && track.getSettings ? track.getSettings() : {};
        diag("camera-stream", { width: s.width, height: s.height, facingMode: s.facingMode });
        if (track) track.addEventListener("ended", () => diag("camera-track-ended"));
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          video.play().catch(() => {});
        }
      })
      .catch((err) => {
        console.error(err);
        diag("camera-error", { name: err && err.name, message: err && err.message });
        if (!cancelled) setError(cameraErrorText(err));
      });

    return () => {
      cancelled = true;
      stopStream(streamRef.current);
      streamRef.current = null;
      diag("camera-closed");
    };
    // guides se ne menjaju dok je kamera otvorena
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    function measure() {
      const v = videoRef.current;
      if (v && v.videoWidth) setFrame(containRect(v.clientWidth, v.clientHeight, v.videoWidth, v.videoHeight));
    }
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  async function takePhoto() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || taking) return;
    setTaking(true);
    // Samo delovi u okvirima: ostatak slike (ivice papira, sto, senke) citac vidi kao "cifre".
    // Bez okvira: ceo kadar (aplikacija sama trazi natpise na slici).
    const full = { x: 0, y: 0, width: video.videoWidth, height: video.videoHeight };
    const crops = guides.length ? guides.map((g) => {
      const el = guideRefs.current[g.id];
      const crop = el
        ? guideToVideoRect(video.getBoundingClientRect(), el.getBoundingClientRect(), video.videoWidth, video.videoHeight)
        : full;
      return { id: g.id, crop };
    }) : [{ id: "scene", crop: full }];
    // Slike se prave pre gasenja kamere (drawImage cita trenutni kadar)
    const files = await Promise.all(crops.map(({ id, crop }) => cropToFile(video, crop, id)));
    stopStream(streamRef.current);
    streamRef.current = null;
    diag("camera-captured", { video: [video.videoWidth, video.videoHeight], crops });
    setTaking(false);
    if (files.some((f) => !f)) {
      diag("camera-capture-failed");
      setError("Slikanje nije uspelo, pokušajte ponovo.");
      return;
    }
    const byId = {};
    crops.forEach(({ id }, i) => {
      byId[id] = files[i];
      diag("camera-blob", { id, bytes: files[i].size });
      diagImage("isecak-" + id + ".jpg", files[i]);
    });
    onCapture(byId);
  }

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-black text-white" role="dialog" aria-label="Kamera">
      <div className="flex items-center justify-between px-3 py-3">
        <span className="text-sm text-white/70">{hint}</span>
        <button type="button" className={closeBtn} aria-label="Zatvori kameru" onClick={onClose}>
          <X size={20} />
        </button>
      </div>

      <div className="relative min-h-0 flex-1">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            setFrame(containRect(v.clientWidth, v.clientHeight, v.videoWidth, v.videoHeight));
            setReady(true);
          }}
          className="h-full w-full object-contain"
        />
        {/* Okviri za nisanjenje; cita se samo ono sto je unutra */}
        {ready && !error && frame ? (
          <div
            className="pointer-events-none absolute"
            style={{ left: frame.left, top: frame.top, width: frame.width, height: frame.height }}
          >
            {guides.map((g) => (
              <div
                key={g.id}
                className="absolute inset-x-[6%]"
                style={{ top: g.top + "%", height: g.height + "%" }}
              >
                <div
                  ref={(el) => {
                    guideRefs.current[g.id] = el;
                  }}
                  className="absolute inset-0 rounded-2xl border-[3px] shadow-[0_0_0_1px_rgba(0,0,0,0.6)]"
                  style={{ borderColor: g.color }}
                />
                {g.label ? (
                  <span
                    className="absolute -top-6 left-1 rounded-md px-1.5 py-0.5 text-xs font-semibold text-black"
                    style={{ backgroundColor: g.color }}
                  >
                    {g.label}
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}

        {error ? (
          <div className="absolute inset-0 flex items-center justify-center p-6">
            <div
              role="alert"
              className="flex max-w-sm items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-sm text-red-300"
            >
              <CircleAlert size={18} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex items-center justify-center px-4 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {error ? (
          <button type="button" className={btn("secondary", "lg")} onClick={onClose}>
            Nazad
          </button>
        ) : (
          <button
            type="button"
            aria-label="Slikaj"
            onClick={takePhoto}
            disabled={!ready || taking}
            className="h-18 w-18 rounded-full border-4 border-white bg-[#FACC15] shadow-lg transition active:scale-90 disabled:opacity-40"
          />
        )}
      </div>
    </div>
  );
}

export default CameraCapture;
