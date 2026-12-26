import { Link, useLocation } from "react-router-dom";
import {
  House,
  SquarePen,
  ChartColumn,
  ScanLine,
} from "lucide-react";
import { getToken } from "../api/tokenStorage";
import { ADMIN, isKonobarPath, tokenRole } from "../utils/roles";

// Stavke donjeg menija (samo telefon). `match` oznacava i povezane stranice.
const ITEMS = [
  {
    to: "/",
    label: "Početna",
    Icon: House,
    match: (p) => p === "/",
  },
  {
    to: "/daily-reports",
    label: "Unesi",
    Icon: SquarePen,
    match: (p) =>
      p === "/daily-reports" ||
      p === "/clearing-snapshots" ||
      p === "/report-details" ||
      p.startsWith("/daily-report/"),
  },
  {
    to: "/all-reports",
    label: "Analitika",
    Icon: ChartColumn,
    match: (p) => p === "/all-reports",
  },
  {
    to: "/ocitavanja",
    label: "Očitavanja",
    Icon: ScanLine,
    match: (p) => p === "/ocitavanja",
  },
];

function BottomNav() {
  const { pathname } = useLocation();

  // Token se cita pri svakom renderu; prijava/odjava menjaju rutu pa se meni osvezi.
  // Meni je admin navigacija: konobar je ne vidi, a ni admin na /konobar (task 031).
  var token = getToken();
  if (!token || pathname === "/login") return null;
  if (tokenRole(token) !== ADMIN || isKonobarPath(pathname)) return null;

  return (
    <>
      {/* Prazan prostor da meni ne prekrije dno sadrzaja */}
      <div
        aria-hidden="true"
        className="h-[calc(4rem+env(safe-area-inset-bottom))] md:hidden"
      />

      <nav
        aria-label="Glavna navigacija"
        className="fixed bottom-0 left-0 z-50 w-full border-t border-white/10 bg-[#2A2F36]/95 backdrop-blur md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <ul
          className="grid h-16"
          style={{ gridTemplateColumns: `repeat(${ITEMS.length}, minmax(0, 1fr))` }}
        >
          {ITEMS.map((item) => {
            const { to, label, match } = item;
            const Icon = item.Icon;
            const active = match(pathname);

            return (
              <li key={to}>
                <Link
                  to={to}
                  aria-current={active ? "page" : undefined}
                  className={[
                    "flex h-full flex-col items-center justify-center gap-0.5 text-[11px] transition-colors",
                    active
                      ? "font-semibold text-[#FACC15]"
                      : "text-white/60 active:text-white",
                  ].join(" ")}
                >
                  <span
                    className={[
                      "flex h-7 w-12 items-center justify-center rounded-full transition-colors",
                      active ? "bg-[#FACC15]/15" : "",
                    ].join(" ")}
                  >
                    <Icon size={20} strokeWidth={active ? 2.4 : 2} />
                  </span>
                  <span className="leading-none">{label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

export default BottomNav;
