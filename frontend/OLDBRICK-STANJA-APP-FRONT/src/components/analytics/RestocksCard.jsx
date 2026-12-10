import { Truck } from "lucide-react";
import { fmt, shortDate } from "./periodUtils";

// Dopune po pivu u izabranom periodu (task 020).
function RestocksCard({ restocks }) {
  if (!restocks?.items?.length) return null;

  return (
    <section aria-label="Dopune" className="rounded-2xl bg-[#2A2F36] p-4 ring-1 ring-white/10">
      <h2 className="flex items-center gap-2 text-base font-semibold text-white">
        <Truck size={18} className="text-[#FACC15]" />
        Dopune
      </h2>
      <p className="mt-1 text-xs text-white/50">Koliko je dopunjeno u izabranom periodu.</p>

      <div className="mt-3 overflow-hidden rounded-xl ring-1 ring-white/10">
        <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-3 bg-white/5 px-3 py-2 text-[11px] text-white/50">
          <span>Pivo</span>
          <span className="w-10 text-right">Puta</span>
          <span className="w-16 text-right">Ukupno</span>
          <span className="w-16 text-right">Na svakih</span>
        </div>

        <ul className="divide-y divide-white/5">
          {restocks.items.map((r) => {
            const digits = r.jedinica === "g" ? 0 : 1;
            return (
              <li
                key={r.idPiva}
                className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-x-3 px-3 py-2 text-sm"
              >
                <span className="min-w-0 leading-tight">
                  <span className="break-words text-white">{r.nazivPiva}</span>
                  <span className="block text-[11px] text-white/40">
                    prosek {fmt(r.prosek, digits)} {r.jedinica} · poslednja {shortDate(r.poslednja)}
                  </span>
                </span>
                <span className="w-10 text-right text-[13px] tabular-nums text-white/70">{r.brojDopuna}</span>
                <span className="w-16 text-right text-[13px] tabular-nums text-white">
                  {fmt(r.ukupno, 0)} {r.jedinica}
                </span>
                <span className="w-16 text-right text-[13px] tabular-nums text-white/70">
                  {r.prosekDanaIzmedju === null ? "–" : `${fmt(r.prosekDanaIzmedju, 1)} d`}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      <p className="mt-3 text-[11px] text-white/40">
        „Na svakih“ = prosečan broj dana između dve dopune istog piva (trajanje bureta/kese).
      </p>
    </section>
  );
}

export default RestocksCard;
