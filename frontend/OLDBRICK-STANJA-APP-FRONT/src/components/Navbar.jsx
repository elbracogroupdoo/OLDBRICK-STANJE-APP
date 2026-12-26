import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useLocation } from "react-router-dom";
import { LogIn, LogOut } from "lucide-react";
import ThemeToggle from "./ThemeToggle.jsx";
import { ADMIN, homeForRole, tokenRole } from "../utils/roles";

function Navbar() {
  const navigate = useNavigate();

  // Token se cita pri svakom renderu (promena rute ponovo renderuje Navbar);
  // "auth-changed" (npr. 401) samo okida novi render.
  const [, setAuthVersion] = useState(0);
  const token = localStorage.getItem("token");
  const hasToken = !!token;
  // Konobar (USER) ne vidi admin linkove (task 031)
  const role = tokenRole(token);
  const isAdmin = role === ADMIN;

  const location = useLocation();
  const isAuthActive = location.pathname === "/login";

  useEffect(() => {
    const syncAuth = () => setAuthVersion((v) => v + 1);
    window.addEventListener("auth-changed", syncAuth);
    return () => window.removeEventListener("auth-changed", syncAuth);
  }, []);

  const handleAuthClick = () => {
    const token = localStorage.getItem("token");

    if (!token) {
      navigate("/login");
      return;
    }

    localStorage.removeItem("token");
    window.dispatchEvent(new Event("auth-changed"));
    navigate("/login");
  };

  return (
    <header className="fixed top-0 left-0 w-full z-50 bg-[#2A2F36] border-b border-white/10 text-white">
      <nav className="flex w-full items-center justify-between px-4 py-3">
        {/* Brand */}
        <NavLink
          to={hasToken ? homeForRole(role) : "/login"}
          className="font-semibold tracking-tight text-[#FACC15]"
        >
          Oldbrick • Stanja
        </NavLink>

        {/* Desktop links */}
        <div className="hidden items-center gap-2 md:flex">
          {isAdmin ? (
          <>
          <NavLink
            to="/"
            className={({ isActive }) =>
              [
                "rounded-lg px-3 py-2 text-sm transition hover:bg-white/10",
                isActive
                  ? "bg-white/10 text-[#FACC15] font-medium"
                  : "text-white/80",
              ].join(" ")
            }
          >
            Početna
          </NavLink>

          <NavLink
            to="/daily-reports"
            className={({ isActive }) =>
              [
                "rounded-lg px-3 py-2 text-sm transition hover:bg-white/10",
                isActive
                  ? "bg-white/10 text-[#FACC15] font-medium"
                  : "text-white/80",
              ].join(" ")
            }
          >
            Unesi stanje
          </NavLink>
          <NavLink
            to="/all-reports"
            className={({ isActive }) =>
              [
                "rounded-lg px-3 py-2 text-sm transition hover:bg-white/10",
                isActive
                  ? "bg-white/10 text-[#FACC15] font-medium"
                  : "text-white/80",
              ].join(" ")
            }
          >
            Analitika
          </NavLink>
          <NavLink
            to="/ocitavanja"
            className={({ isActive }) =>
              [
                "rounded-lg px-3 py-2 text-sm transition hover:bg-white/10",
                isActive
                  ? "bg-white/10 text-[#FACC15] font-medium"
                  : "text-white/80",
              ].join(" ")
            }
          >
            Očitavanja
          </NavLink>
          </>
          ) : null}

          <ThemeToggle />

          {/* AUTH */}
          <button
            type="button"
            onClick={handleAuthClick}
            className={[
              "rounded-lg px-3 py-2 text-sm transition hover:bg-white/10 cursor-pointer",
              isAuthActive
                ? "bg-white/10 text-[#FACC15] font-medium"
                : "text-white/80",
            ].join(" ")}
          >
            {hasToken ? "Odjavi se" : "Prijavljivanje"}
          </button>
        </div>

        {/* Mobile: prijava/odjava (navigacija je u donjem meniju) */}
        <div className="flex items-center gap-1 md:hidden">
          <ThemeToggle />
          <button
            type="button"
            className="rounded-lg p-2 text-white/80 hover:bg-white/10 cursor-pointer"
            aria-label={hasToken ? "Odjavi se" : "Prijavljivanje"}
            onClick={handleAuthClick}
          >
            {hasToken ? <LogOut size={20} /> : <LogIn size={20} />}
          </button>
        </div>
      </nav>

    </header>
  );
}

export default Navbar;
