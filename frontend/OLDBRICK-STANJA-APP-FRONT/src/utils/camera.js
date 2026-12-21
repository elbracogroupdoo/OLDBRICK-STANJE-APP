// Kamera u stranici (getUserMedia) radi samo u sigurnom kontekstu: HTTPS ili localhost (task 032).
export function canUseLiveCamera() {
  return (
    typeof window !== "undefined" &&
    window.isSecureContext === true &&
    typeof navigator !== "undefined" &&
    !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)
  );
}

// Okvir za nisanjenje u kameri, u procentima prikazane slike (top/height), task 032.
// Samo za probe sa jednim brojem ili tekstom; "Vaga + pivo" slika ceo kadar bez okvira
// (aplikacija sama nalazi broj i naziv, utils/sceneText.js).
export const SINGLE_GUIDE = [{ id: "main", label: "", top: 38, height: 24, color: "#FACC15" }];
