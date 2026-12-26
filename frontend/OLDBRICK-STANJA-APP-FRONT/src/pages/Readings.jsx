import { useEffect, useState } from "react";
import { getAllReportDates } from "../api/helpers";
import ReadingsDayList from "../components/ReadingsDayList";
import { defaultReadingDate, formatDayLabel } from "../utils/readingValue";

// Ocitavanja konobara (task 037): za izabrani dan (nalog) lista piva kao u dnevnom unosu, sa onim
// sto su konobari poslali i sta jos fali. Admin vidi sliku i moze da ispravi vrednost.
// Kasnije: AUTO/MANUAL upis u dnevno stanje.

function Readings() {
  const [date, setDate] = useState(() => defaultReadingDate());
  const [nalozi, setNalozi] = useState(() => new Map());

  useEffect(() => {
    getAllReportDates()
      .then((dates) => setNalozi(new Map(dates.map((d) => [d.datum, d.idNaloga]))))
      .catch(() => {});
  }, []);

  const idNaloga = nalozi.get(date);

  return (
    <div className="flex justify-center px-3 pt-20 pb-24 text-left">
      <div className="w-full max-w-2xl space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-white">Očitavanja konobara</h1>
            <p className="text-xs text-white/50">Po danu (nalogu) koji je konobar izabrao. Slike se čuvaju 14 dana.</p>
          </div>
          <input
            type="date"
            value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className="rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white"
            aria-label="Dan"
          />
        </div>

        <ReadingsDayList
          date={date}
          editable
          header={
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-sm font-medium capitalize text-white">{formatDayLabel(date)}</span>
              <span className={"text-xs " + (idNaloga ? "text-emerald-300" : "text-amber-200")}>
                {idNaloga ? "nalog postoji" : "nalog još nije napravljen"}
              </span>
            </div>
          }
        />
      </div>
    </div>
  );
}

export default Readings;
