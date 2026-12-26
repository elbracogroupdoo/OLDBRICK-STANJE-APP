import httpClient from "./httpClient";

// Ocitavanja konobara za admina (task 037)

// date: "YYYY-MM-DD" (beogradsko vreme) -> [{ id, createdAt, username, vrsta, nazivPiva, ... , imaSliku }]
export async function getReadings(date) {
  const { data } = await httpClient.get("/api/readings", { params: { date } });
  return data;
}

// Slika ocitavanja kao object URL (treba token, pa ne moze obican <img src>); pozivalac oslobadja URL
export async function getReadingImageUrl(id) {
  const { data } = await httpClient.get(`/api/readings/${id}/image`, { responseType: "blob" });
  return URL.createObjectURL(data);
}

// Ispravka admina; adminVrednost = null vraca na vrednost konobara
export async function updateReading(id, adminVrednost) {
  const { data } = await httpClient.put(`/api/readings/${id}`, { adminVrednost });
  return data;
}
