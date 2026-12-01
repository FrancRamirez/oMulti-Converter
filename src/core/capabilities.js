// Detección de capacidades: prueba qué formatos puede codificar realmente el navegador.
// Si un formato no está soportado, convertToBlob devuelve PNG, así que se compara el tipo.

const CANDIDATOS = [
  { mime: 'image/jpeg', etiqueta: 'JPEG', ext: 'jpg', conCalidad: true, calidadDefecto: 90 },
  { mime: 'image/png', etiqueta: 'PNG', ext: 'png', conCalidad: false },
  { mime: 'image/webp', etiqueta: 'WebP', ext: 'webp', conCalidad: true, calidadDefecto: 85 }
];

async function puedeCodificar(mime) {
  try {
    const canvas = new OffscreenCanvas(1, 1);
    canvas.getContext('2d').fillRect(0, 0, 1, 1);
    const blob = await canvas.convertToBlob({ type: mime, quality: 0.5 });
    return blob.type === mime;
  } catch {
    return false;
  }
}

export async function detectarFormatos() {
  if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') {
    return [];
  }
  const resultados = await Promise.all(
    CANDIDATOS.map(async (f) => ((await puedeCodificar(f.mime)) ? f : null))
  );
  return resultados.filter(Boolean);
}
