// Cálculo de dimensiones finales. Se usa desde el worker (y es fácil de probar aparte).
// opciones: { modo: 'none'|'px'|'porcentaje'|'lado', ancho, alto, mantener, porcentaje, lado, noAgrandar }

export function calcularDimensiones(w, h, o) {
  let nw = w;
  let nh = h;

  switch (o.modo) {
    case 'px': {
      if (o.mantener) {
        // Con proporción, ancho × alto es una caja donde la imagen debe caber.
        // Así un lote con fotos horizontales y verticales no se deforma.
        let f = Math.min(o.ancho / w, o.alto / h);
        if (o.noAgrandar) f = Math.min(f, 1);
        nw = w * f;
        nh = h * f;
      } else {
        nw = o.noAgrandar ? Math.min(o.ancho, w) : o.ancho;
        nh = o.noAgrandar ? Math.min(o.alto, h) : o.alto;
      }
      break;
    }
    case 'porcentaje': {
      const p = o.noAgrandar ? Math.min(o.porcentaje, 100) : o.porcentaje;
      nw = (w * p) / 100;
      nh = (h * p) / 100;
      break;
    }
    case 'lado': {
      let f = o.lado / Math.max(w, h);
      if (o.noAgrandar) f = Math.min(f, 1);
      nw = w * f;
      nh = h * f;
      break;
    }
  }
  return { ancho: Math.max(1, Math.round(nw)), alto: Math.max(1, Math.round(nh)) };
}
