import { useEffect, useState } from "react";
import { Camera, CircleAlert, Clock, ScanLine } from "lucide-react";
import { Link } from "react-router-dom";
import { getKonobarMe } from "../../api/konobarApi";
import { btn } from "../../components/ui/buttons";

// Pocetna za konobara (task 031). Prvi "shell"; slikanje vage dolazi u sledecem tasku.
function KonobarHome() {
  const [me, setMe] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    getKonobarMe()
      .then((data) => {
        if (!cancelled) setMe(data);
      })
      .catch(() => {
        if (!cancelled) setError("Ne mogu da učitam podatke. Proverite internet i osvežite stranicu.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    // #root ima padding 2rem (App.css), pa visinu umanjujemo za 4rem
    <div className="flex min-h-[calc(100dvh-4rem)] justify-center pt-14 pb-4 text-left sm:px-4">
      <div className="w-full max-w-md space-y-4">
        <div>
          <p className="text-sm text-white/60">Zdravo,</p>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            {me && me.username ? me.username : " "}
          </h1>
        </div>

        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-sm text-red-300"
          >
            <CircleAlert size={18} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        {/* Glavna akcija; aktivira se kad bude gotovo slikanje vage */}
        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#2A2F36] p-5 shadow-xl shadow-black/20">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FACC15] text-black shadow-lg shadow-[#FACC15]/25">
              <Camera size={24} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold text-white">Slikaj vagu</h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-medium text-white/70">
                  <Clock size={12} />
                  Proba
                </span>
              </div>
              <p className="mt-1 text-sm text-white/60">
                Izaberite pivo, uslikajte displej vage i pošaljite. Administrator proverava i
                potvrđuje unos.
              </p>
            </div>
          </div>

          {/* Probni skener (task 032): cita tekst sa papira; vaga i slanje adminu dolaze kasnije */}
          <Link to="/konobar/skener" className={btn("primary", "lg") + " mt-5 w-full"}>
            <ScanLine size={18} />
            Probaj skener
          </Link>
        </div>
      </div>
    </div>
  );
}

export default KonobarHome;
