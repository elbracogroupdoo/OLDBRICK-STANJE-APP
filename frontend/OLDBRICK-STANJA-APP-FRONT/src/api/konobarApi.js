import httpClient from "./httpClient";

// Konobarski deo (task 031). Dostupno ulogama USER i ADMIN.

export async function getKonobarMe() {
  const { data } = await httpClient.get("/api/konobar/me");
  return data;
}

// Aktivna piva [{ id, nazivPiva }] — skener poredi procitan naziv sa ovim nazivima (task 032)
export async function getKonobarBeers() {
  const { data } = await httpClient.get("/api/konobar/beers");
  return data;
}
