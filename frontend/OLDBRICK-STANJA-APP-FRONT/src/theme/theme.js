import { useSyncExternalStore } from "react";

// Tema aplikacije: "dark" (podrazumevano) ili "light".
// Cuva se u localStorage ("theme") i kao atribut data-theme na <html> (pocetna vrednost se
// postavlja inline skriptom u index.html, da nema treptanja pri ucitavanju).

const KEY = "theme";
const listeners = new Set();

export function getTheme() {
  return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
}

export function setTheme(theme) {
  if (theme === "light") {
    document.documentElement.setAttribute("data-theme", "light");
  } else {
    document.documentElement.removeAttribute("data-theme");
  }

  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // privatni rezim bez localStorage: tema vazi samo dok je strana otvorena
  }

  listeners.forEach((listener) => listener());
}

export function toggleTheme() {
  setTheme(getTheme() === "light" ? "dark" : "light");
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTheme() {
  return useSyncExternalStore(subscribe, getTheme, () => "dark");
}
