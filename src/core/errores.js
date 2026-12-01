// Mensajes de error pensados para la persona: qué pasó y qué puede hacer.

export class ErrorLectura extends Error {
  constructor() {
    super('lectura');
    this.name = 'ErrorLectura';
  }
}

export class ErrorSalida extends Error {
  constructor() {
    super('salida');
    this.name = 'ErrorSalida';
  }
}

const MEMORIA = /memory|memoria|allocation|allocat|too large|out of range|invalid array length/i;

export function describirError(err) {
  if (err?.name === 'ErrorLectura') {
    return 'No se pudo leer la imagen. Puede estar dañada o estar en un formato que este navegador no abre.';
  }
  if (err?.name === 'ErrorSalida') {
    return 'El navegador no pudo generar la imagen de salida, probablemente por falta de memoria. Prueba con un tamaño menor.';
  }
  if (err instanceof RangeError || MEMORIA.test(`${err?.name ?? ''} ${err?.message ?? ''}`)) {
    return 'La imagen es demasiado grande para la memoria disponible. Prueba con un tamaño menor o conviértela sola, sin otras imágenes en cola.';
  }
  return 'No se pudo convertir la imagen. Prueba con otro formato o con un tamaño menor.';
}

export const MENSAJE_WORKER_CAIDO =
  'El procesador se detuvo, probablemente por falta de memoria. Prueba con un tamaño menor o conviértela sola.';

// Pista adicional según el tipo de archivo (HEIC llega con las fotos de iPhone).
export function pistaFormato(nombre, tipo = '') {
  if (/\.(heic|heif)$/i.test(nombre) || /heic|heif/i.test(tipo)) {
    return ' Las fotos HEIC (iPhone) se podrán abrir más adelante; mientras tanto, expórtalas como JPEG.';
  }
  return '';
}
