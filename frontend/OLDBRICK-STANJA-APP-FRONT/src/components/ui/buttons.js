// Zajednicki izgled dugmadi (task 025). Koristi se kao className:
//   className={btn("primary")}            -> zuto, glavna akcija
//   className={btn("secondary", "lg")}    -> neutralno
//   className={btn("danger")}             -> brisanje
//   className={closeBtn}                  -> okruglo "X" u modalima
// Klase su birane tako da rade i u svetloj temi (vidi index.css).

const base =
  "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100";

const variants = {
  primary:
    "bg-[#FACC15] text-black font-semibold shadow-md shadow-[#FACC15]/20 hover:bg-[#fde047]",
  secondary:
    "border border-white/10 bg-white/5 text-white shadow-sm hover:border-white/20 hover:bg-white/10",
  danger:
    "border border-red-500/40 bg-red-500/10 text-red-300 hover:bg-red-500/20",
};

const sizes = {
  sm: "h-8 px-3 text-xs",
  md: "h-11 px-4 text-sm",
  lg: "h-12 px-5 text-base",
};

export function btn(variant = "secondary", size = "md") {
  return `${base} ${variants[variant]} ${sizes[size]}`;
}

export const closeBtn =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white active:scale-95";
