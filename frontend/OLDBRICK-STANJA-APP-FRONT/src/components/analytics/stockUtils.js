// Pragovi za zalihu (task 020): crveno ispod 3 dana, zuto ispod 7.
export const STOCK_RED_DAYS = 3;
export const STOCK_YELLOW_DAYS = 7;

export function stockLevel(days) {
  if (days === null || days === undefined) return "none";
  if (days < STOCK_RED_DAYS) return "red";
  if (days < STOCK_YELLOW_DAYS) return "yellow";
  return "green";
}

// Broj piva kojima zaliha istice uskoro (oznaka na tabu "Zaliha")
export function lowStockCount(stock) {
  return stock?.items?.filter((s) => stockLevel(s.dovoljnoZaDana) === "red").length ?? 0;
}
