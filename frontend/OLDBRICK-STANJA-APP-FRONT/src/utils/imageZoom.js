// Uvecanje slike na dupli klik (task 044).

export const ZOOM = 2.5;

// Deo <img> elementa koji zaista zauzima slika kod object-contain (ostalo su prazne trake).
export function containedRect(box, naturalW, naturalH) {
  if (!naturalW || !naturalH) return box;
  const scale = Math.min(box.width / naturalW, box.height / naturalH);
  const width = naturalW * scale;
  const height = naturalH * scale;
  return { left: box.left + (box.width - width) / 2, top: box.top + (box.height - height) / 2, width, height };
}

// Klik (clientX/Y) na prikazanoj slici -> velicina uvecane slike i scroll tako da kliknuta tacka
// bude u sredini prozora. Klik van slike (prazna traka) racuna se kao njena ivica.
export function zoomAt(content, clickX, clickY, view, zoom = ZOOM) {
  const fx = Math.min(1, Math.max(0, (clickX - content.left) / content.width));
  const fy = Math.min(1, Math.max(0, (clickY - content.top) / content.height));
  const width = content.width * zoom;
  const height = content.height * zoom;
  return {
    width,
    height,
    scrollLeft: Math.max(0, Math.min(width - view.width, fx * width - view.width / 2)),
    scrollTop: Math.max(0, Math.min(height - view.height, fy * height - view.height / 2)),
  };
}
