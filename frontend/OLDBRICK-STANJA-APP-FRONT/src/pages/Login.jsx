import { useState } from "react";
import { login } from "../api/authApi";
import { useLocation, useNavigate } from "react-router-dom";
import { Beer, CircleAlert, Eye, EyeOff, Loader2, Lock, User } from "lucide-react";
import { btn } from "../components/ui/buttons";
import { getToken } from "../api/tokenStorage";
import { loginRedirect, tokenRole } from "../utils/roles";

// Polje sa ikonicom levo (task 030). Klase rade i u svetloj temi (vidi index.css).
const inputClass =
  "h-12 w-full rounded-xl border border-white/10 bg-white/5 pl-11 pr-4 text-base text-white placeholder:text-white/30 transition focus:border-[#FACC15]/60 focus:bg-white/10 focus:outline-none focus:ring-2 focus:ring-[#FACC15]/30 disabled:opacity-60";

function Login() {
  var [username, setUsername] = useState("");
  var [password, setPassword] = useState("");
  var [showPassword, setShowPassword] = useState(false);

  var [isLoading, setIsLoading] = useState(false);
  var [error, setError] = useState("");

  var navigate = useNavigate();
  var location = useLocation();
  // Posle prijave nazad tamo gde je korisnik krenuo (npr. Analitika), task 029;
  // konobar uvek u svoj deo (task 031)
  var from = location.state && location.state.from;

  async function handleSubmit(e) {
    e.preventDefault();

    setError("");
    setIsLoading(true);

    try {
      await login({ username: username, password: password });
      navigate(loginRedirect(tokenRole(getToken()), from), { replace: true });
    } catch (err) {
      var message =
        (err &&
          err.response &&
          err.response.data &&
          (err.response.data.errorMessage ||
            err.response.data.message ||
            err.response.data.title)) ||
        (err && err.message) ||
        "Prijava nije uspela.";

      setError(message);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    // #root ima padding 2rem (App.css), pa visinu umanjujemo za 4rem da nema praznog skrola
    <div className="relative flex min-h-[calc(100dvh-4rem)] items-center justify-center pt-14 pb-4 text-left sm:px-4">
      {/* Blagi zuti sjaj u pozadini */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/3 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FACC15]/10 blur-3xl sm:h-96 sm:w-96"
      />

      <div className="relative w-full max-w-sm sm:max-w-md">
        {/* Logo i naslov */}
        <div className="mb-6 flex flex-col items-center text-center sm:mb-8">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FACC15] text-black shadow-lg shadow-[#FACC15]/25 sm:h-16 sm:w-16">
            <Beer size={30} strokeWidth={2.2} />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Dobrodošli
          </h1>
          <p className="mt-1 text-sm text-white/60">
            Prijavite se na <span className="font-medium text-[#FACC15]">Oldbrick • Stanja</span>
          </p>
        </div>

        {/* Kartica sa formom */}
        <div className="rounded-2xl border border-white/10 bg-[#2A2F36] p-5 shadow-xl shadow-black/20 sm:p-8">
          {error ? (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-sm text-red-300"
            >
              <CircleAlert size={18} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
            <div>
              <label htmlFor="login-username" className="mb-1.5 block text-sm font-medium text-white/80">
                Korisničko ime
              </label>
              <div className="relative">
                <User
                  size={18}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/40"
                />
                <input
                  id="login-username"
                  value={username}
                  onChange={function (e) {
                    setUsername(e.target.value);
                  }}
                  disabled={isLoading}
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="Unesite korisničko ime"
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="mb-1.5 block text-sm font-medium text-white/80">
                Lozinka
              </label>
              <div className="relative">
                <Lock
                  size={18}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/40"
                />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={function (e) {
                    setPassword(e.target.value);
                  }}
                  disabled={isLoading}
                  autoComplete="current-password"
                  placeholder="Unesite lozinku"
                  className={inputClass + " pr-12"}
                />
                <button
                  type="button"
                  onClick={function () {
                    setShowPassword(!showPassword);
                  }}
                  aria-label={showPassword ? "Sakrij lozinku" : "Prikaži lozinku"}
                  title={showPassword ? "Sakrij lozinku" : "Prikaži lozinku"}
                  className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-white/50 transition hover:bg-white/10 hover:text-white"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading || !username || !password}
              className={btn("primary", "lg") + " mt-2 w-full cursor-pointer"}
            >
              {isLoading ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  Prijavljivanje…
                </>
              ) : (
                "Prijavi se"
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default Login;
