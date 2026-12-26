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

// Ocitavanje iz skenera (task 037): { vrsta: "vaga"|"brojac", idPiva, tocilica, linija, uredjaj,
// prepoznato, vrednost, sigurnost, slika (JPEG base64) } -> { id }
export async function postKonobarReading(reading) {
  const { data } = await httpClient.post("/api/konobar/readings", reading);
  return data;
}
