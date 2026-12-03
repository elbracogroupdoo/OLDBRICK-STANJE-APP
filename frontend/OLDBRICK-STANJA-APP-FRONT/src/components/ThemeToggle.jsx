import { Moon, Sun } from "lucide-react";
import { toggleTheme, useTheme } from "../theme/theme";

// Dugme za promenu teme: u tamnoj temi prikazuje sunce (prebaci na svetlu), u svetloj mesec.
function ThemeToggle({ className = "" }) {
  const theme = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Uključi svetlu temu" : "Uključi tamnu temu"}
      title={isDark ? "Svetla tema" : "Tamna tema"}
      className={`rounded-lg p-2 text-white/80 transition hover:bg-white/10 cursor-pointer ${className}`}
    >
      {isDark ? <Sun size={20} /> : <Moon size={20} />}
    </button>
  );
}

export default ThemeToggle;
