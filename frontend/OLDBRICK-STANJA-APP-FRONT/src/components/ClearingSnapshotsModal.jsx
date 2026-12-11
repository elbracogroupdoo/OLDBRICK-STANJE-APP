import { useEffect, useState } from "react";
import { getAllArticles } from "../api/helpers"; // ispravi putanju
import CleaningSnapshotsForm from "./ClearingSnapshots";
import { ModalHeader, modalBackdrop, modalPanel } from "./ui/modal";
import { Droplets } from "lucide-react";
import ClipLoader from "react-spinners/ClipLoader";

function CleaningSnapshotsModal({
  open,
  onClose,
  idNaloga,
  datum,
  onSaved,
  isReportCalculated,
}) {
  const [beers, setBeers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    if (!open) return;

    setLoadError("");
    setLoading(true);

    getAllArticles()
      .then((all) => {
        const onlyKesa = (all || [])
          .filter(
            (x) => (x.tipMerenja || "").toLowerCase() === "kesa" && x.isActive,
          )
          .map((x) => ({
            idPiva: x.id,
            naziv: x.nazivPiva,
            brojTocilica: x.brojTocilica ?? 1,
          }));

        setBeers(onlyKesa);
      })
      .catch((e) => {
        console.error(e);
        setLoadError("Ne mogu da učitam listu piva.");
        setBeers([]);
      })
      .finally(() => setLoading(false));
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className={modalBackdrop} onClick={onClose} />

      <div className={`${modalPanel} max-h-[85dvh] max-w-lg overflow-y-auto`}>
        <ModalHeader
          icon={<Droplets size={20} />}
          title="Pranje točilica"
          subtitle="Početni brojač posle pranja, za BROJAČ piva"
          onClose={onClose}
        />

        {loading ? (
          <div className="flex items-center gap-2 text-sm text-white/60">
            <ClipLoader size={16} color="#FACC15" />
            Učitavam piva…
          </div>
        ) : loadError ? (
          <div className="text-sm text-red-400">{loadError}</div>
        ) : (
          <CleaningSnapshotsForm
            idNaloga={idNaloga}
            datum={datum}
            beers={beers}
            isReportCalculated={isReportCalculated}
            onSaved={() => {
              onClose?.();
              onSaved?.();
            }}
          />
        )}
      </div>
    </div>
  );
}

export default CleaningSnapshotsModal;
