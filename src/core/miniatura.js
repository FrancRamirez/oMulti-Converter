// Miniaturas para la galería. Se generan de una en una para no disparar la memoria
// cuando se cargan muchas fotos grandes.
const LADO = 320;
let cadena = Promise.resolve();

async function generar(archivo) {
  let bmp;
  try {
    bmp = await createImageBitmap(archivo, {
      resizeWidth: LADO,
      resizeQuality: 'medium',
      imageOrientation: 'from-image'
    });
  } catch {
    bmp = await createImageBitmap(archivo);
  }
  try {
    const f = Math.min(1, LADO / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * f));
    const h = Math.max(1, Math.round(bmp.height * f));
    const canvas = new OffscreenCanvas(w, h);
    canvas.getContext('2d').drawImage(bmp, 0, 0, w, h);
    // WebP admite transparencia; si el navegador no lo codifica, devuelve PNG.
    return await canvas.convertToBlob({ type: 'image/webp', quality: 0.7 });
  } finally {
    bmp.close();
  }
}

// Devuelve una promesa con el Blob de la miniatura, o null si falla o ya no se necesita.
export function crearMiniatura(archivo, yaNoSeNecesita = () => false) {
  const tarea = cadena.then(() => (yaNoSeNecesita() ? null : generar(archivo))).catch(() => null);
  cadena = tarea.then(() => {}, () => {});
  return tarea;
}
