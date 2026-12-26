import { getAllArticles } from "./helpers";
import { getReadingImageUrl } from "./readingsApi";

// Memorija dok je aplikacija otvorena (task 038), da ponovno otvaranje modala/dana bude trenutno.
// Ocitavanja dana se uvek ponovo preuzimaju u pozadini (konobari salju i dalje); piva i slike ne
// (slika ocitavanja se ne menja, a lista piva se retko menja; osvezi se novim ucitavanjem stranice).

let beers = null;
let beersPromise = null;
const readingsByDate = new Map();
const imageUrls = new Map(); // id -> Promise<objectURL>; URL se ne oslobadja dok je aplikacija otvorena

export function cachedBeers() {
  return beers;
}

export function loadBeers() {
  if (!beersPromise) {
    beersPromise = getAllArticles().then(
      (data) => (beers = data),
      (err) => {
        beersPromise = null;
        throw err;
      },
    );
  }
  return beersPromise;
}

export function cachedReadings(date) {
  return readingsByDate.get(date);
}

export function storeReadings(date, list) {
  readingsByDate.set(date, list);
}

const readyUrls = new Map(); // id -> objectURL, kad je slika vec stigla

// Promise<objectURL>; ista slika se preuzima samo jednom
export function loadReadingImage(id) {
  if (!imageUrls.has(id)) {
    const p = getReadingImageUrl(id).then(
      (url) => {
        readyUrls.set(id, url);
        return url;
      },
      (err) => {
        imageUrls.delete(id);
        throw err;
      },
    );
    imageUrls.set(id, p);
  }
  return imageUrls.get(id);
}

// Vec preuzeta slika (ili null), za prikaz bez cekanja
export function readyReadingImage(id) {
  return readyUrls.get(id) || null;
}
