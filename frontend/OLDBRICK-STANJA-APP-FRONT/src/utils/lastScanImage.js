// Poslednja slika u skeneru cuva se u sessionStorage (task 032). Ako browser na telefonu ponovo
// ucita stranicu (npr. izbaci tab iz memorije), slika se vraca umesto da nestane.

const KEY = "konobar-scan-last-image";
const MAX_CHARS = 3_500_000; // sessionStorage ima ~5 MB; veca slika se ne cuva

// "data:image/jpeg;base64,...." -> File (sinhrono, da moze u useState inicijalizator)
export function dataUrlToFile(dataUrl, name) {
  const match = /^data:([^;,]+);base64,(.*)$/.exec(dataUrl || "");
  if (!match) return null;
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new File([bytes], name, { type: match[1] });
}

export function loadLastImage() {
  try {
    return dataUrlToFile(sessionStorage.getItem(KEY), "poslednja-slika");
  } catch {
    return null;
  }
}

export function saveLastImage(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const value = String(reader.result || "");
        if (value.length <= MAX_CHARS) sessionStorage.setItem(KEY, value);
        else sessionStorage.removeItem(KEY);
        resolve(value.length <= MAX_CHARS);
      } catch {
        resolve(false); // pun storage: slika samo nece preziveti ponovno ucitavanje
      }
    };
    reader.onerror = () => resolve(false);
    reader.readAsDataURL(file);
  });
}
