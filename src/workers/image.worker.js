// Worker de imágenes: decodifica (con orientación EXIF), redimensiona, y codifica.
// Nada de esto toca el hilo principal, así que la interfaz no se congela.
import { calcularDimensiones } from '../core/resize.js';
import { ErrorLectura, ErrorSalida, describirError } from '../core/errores.js';

const avance = (id, valor) => self.postMessage({ id, progreso: valor });

async function decodificar(archivo) {
  // 'from-image' aplica la orientación EXIF. Si el navegador no acepta alguna opción,
  // se prueba con menos opciones.
  const intentos = [
    { imageOrientation: 'from-image', premultiplyAlpha: 'none', colorSpaceConversion: 'default' },
    { imageOrientation: 'from-image' },
    null
  ];
  for (const opciones of intentos) {
    try {
      return opciones ? await createImageBitmap(archivo, opciones) : await createImageBitmap(archivo);
    } catch {
      /* siguiente intento */
    }
  }
  throw new ErrorLectura();
}

function liberar(canvas) {
  canvas.width = 0;
  canvas.height = 0;
}

// Reduce por pasos (mitades sucesivas) para evitar el aspecto "dentado" de reducir de golpe.
function dibujar(bitmap, nw, nh, { esJpeg, fondo }) {
  let fuente = bitmap;
  let fw = bitmap.width;
  let fh = bitmap.height;
  let intermedio = null;

  while (fw >= nw * 2 && fh >= nh * 2) {
    const sw = Math.round(fw / 2);
    const sh = Math.round(fh / 2);
    const c = new OffscreenCanvas(sw, sh);
    const cctx = c.getContext('2d');
    cctx.imageSmoothingEnabled = true;
    cctx.imageSmoothingQuality = 'high';
    cctx.drawImage(fuente, 0, 0, sw, sh);
    if (intermedio) liberar(intermedio);
    intermedio = c;
    fuente = c;
    fw = sw;
    fh = sh;
  }

  const canvas = new OffscreenCanvas(nw, nh);
  // Sin canal alfa en JPEG: no admite transparencia y se rellena con el color de fondo.
  const ctx = canvas.getContext('2d', { alpha: !esJpeg });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (esJpeg) {
    ctx.fillStyle = fondo;
    ctx.fillRect(0, 0, nw, nh);
  }
  ctx.drawImage(fuente, 0, 0, nw, nh);
  if (intermedio) liberar(intermedio);
  return canvas;
}

// Busca la mayor calidad cuyo resultado cabe en maxBytes (búsqueda binaria).
async function buscarCalidad(canvas, mime, maxBytes, alAvanzar) {
  const MAX = 0.98;
  const MIN = 0.05;
  const PASOS = 7;
  const codificar = (q) => canvas.convertToBlob({ type: mime, quality: q });

  const alto = await codificar(MAX);
  if (alto.size <= maxBytes) return { blob: alto, calidad: MAX, alcanzado: true };

  let mejor = await codificar(MIN);
  if (mejor.size > maxBytes) return { blob: mejor, calidad: MIN, alcanzado: false };

  let lo = MIN;
  let hi = MAX;
  let mejorQ = MIN;
  for (let i = 0; i < PASOS; i++) {
    const mid = (lo + hi) / 2;
    const b = await codificar(mid);
    if (b.size <= maxBytes) {
      mejor = b;
      mejorQ = mid;
      lo = mid;
    } else {
      hi = mid;
    }
    alAvanzar((i + 1) / PASOS);
  }
  return { blob: mejor, calidad: mejorQ, alcanzado: true };
}

self.onmessage = async (e) => {
  const { id, archivo, mime, calidad, redimension, fondo, objetivoBytes } = e.data;
  let bitmap;
  let canvas;
  try {
    bitmap = await decodificar(archivo);
    avance(id, 0.2);
    const origen = { ancho: bitmap.width, alto: bitmap.height };
    const { ancho, alto } = calcularDimensiones(bitmap.width, bitmap.height, redimension);

    canvas = dibujar(bitmap, ancho, alto, { esJpeg: mime === 'image/jpeg', fondo });
    bitmap.close(); // ya no se necesita: libera la imagen decodificada antes de codificar
    avance(id, 0.5);

    let blob;
    let calidadUsada = calidad;
    let alcanzado = true;
    if (objetivoBytes) {
      ({ blob, calidad: calidadUsada, alcanzado } = await buscarCalidad(canvas, mime, objetivoBytes, (v) => avance(id, 0.5 + v * 0.45)));
    } else {
      blob = await canvas.convertToBlob({ type: mime, quality: calidad });
    }
    // Un archivo casi vacío indica que el navegador no pudo codificar (por ejemplo, sin memoria).
    if (!blob || blob.size < 20) throw new ErrorSalida();
    self.postMessage({ id, ok: true, blob, ancho, alto, origen, calidadUsada, alcanzado });
  } catch (err) {
    console.error(err); // detalle técnico solo en la consola
    self.postMessage({ id, ok: false, error: describirError(err) });
  } finally {
    bitmap?.close();
    if (canvas) liberar(canvas);
  }
};
