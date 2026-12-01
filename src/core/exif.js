// Lector mínimo de EXIF para JPEG (solo lectura, sin dependencias).
// Nota: al convertir, la imagen se vuelve a dibujar en un canvas, así que el archivo de salida
// nunca conserva metadatos (EXIF, ubicación GPS, etc.). Este módulo solo los muestra.

const TAM_TIPO = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };

function texto(v, pos, largo) {
  let s = '';
  for (let i = 0; i < largo && pos + i < v.byteLength; i++) s += String.fromCharCode(v.getUint8(pos + i));
  return s;
}

function leerIfd(v, base, offset, little) {
  const tags = new Map();
  if (offset < 0 || base + offset + 2 > v.byteLength) return tags;
  const n = v.getUint16(base + offset, little);
  for (let i = 0; i < n; i++) {
    const e = base + offset + 2 + i * 12;
    if (e + 12 > v.byteLength) break;
    const tag = v.getUint16(e, little);
    const tipo = v.getUint16(e + 2, little);
    const cuenta = v.getUint32(e + 4, little);
    const unidad = TAM_TIPO[tipo];
    if (!unidad || cuenta > 1024) continue;
    const bytes = unidad * cuenta;
    const pos = bytes <= 4 ? e + 8 : base + v.getUint32(e + 8, little);
    if (pos < 0 || pos + bytes > v.byteLength) continue;

    let valor;
    if (tipo === 2) {
      valor = texto(v, pos, cuenta).replace(/\0.*$/s, '').trim();
    } else {
      const lista = [];
      for (let k = 0; k < cuenta; k++) {
        if (tipo === 3) lista.push(v.getUint16(pos + k * 2, little));
        else if (tipo === 4) lista.push(v.getUint32(pos + k * 4, little));
        else if (tipo === 5) {
          const num = v.getUint32(pos + k * 8, little);
          const den = v.getUint32(pos + k * 8 + 4, little);
          lista.push(den ? num / den : NaN);
        } else lista.push(v.getUint8(pos + k));
      }
      valor = cuenta === 1 ? lista[0] : lista;
    }
    tags.set(tag, valor);
  }
  return tags;
}

function aGrados(dms, ref) {
  if (!Array.isArray(dms) || dms.length < 3) return NaN;
  const g = dms[0] + dms[1] / 60 + dms[2] / 3600;
  return ref === 'S' || ref === 'W' ? -g : g;
}

const ORIENTACION = {
  1: 'Normal', 2: 'Espejada', 3: 'Girada 180°', 4: 'Espejada vertical',
  5: 'Espejada y girada', 6: 'Girada 90° a la derecha', 7: 'Espejada y girada', 8: 'Girada 90° a la izquierda'
};

function formatear(clave, x) {
  switch (clave) {
    case 'exposicion': return x >= 1 ? `${x} s` : `1/${Math.round(1 / x)} s`;
    case 'apertura': return `f/${x.toFixed(1)}`;
    case 'focal': return `${+x.toFixed(1)} mm`;
    case 'orientacion': return ORIENTACION[x] ?? String(x);
    default: return String(x);
  }
}

function leerTiff(v, base) {
  const orden = texto(v, base, 2);
  if (orden !== 'II' && orden !== 'MM') return null;
  const little = orden === 'II';
  if (v.getUint16(base + 2, little) !== 42) return null;

  const ifd0 = leerIfd(v, base, v.getUint32(base + 4, little), little);
  const exif = ifd0.has(0x8769) ? leerIfd(v, base, ifd0.get(0x8769), little) : new Map();
  const gpsTags = ifd0.has(0x8825) ? leerIfd(v, base, ifd0.get(0x8825), little) : new Map();

  const campos = [];
  const agregar = (etiqueta, valor, clave) => {
    if (valor === undefined || valor === '' || (typeof valor === 'number' && Number.isNaN(valor))) return;
    campos.push({ etiqueta, valor: formatear(clave, valor) });
  };

  const marca = ifd0.get(0x010f);
  const modelo = ifd0.get(0x0110);
  agregar('Cámara', [marca, modelo].filter(Boolean).join(' ') || undefined, 'cam');
  agregar('Objetivo', exif.get(0xa434), 'lente');
  agregar('Fecha de captura', exif.get(0x9003) ?? ifd0.get(0x0132), 'fecha');
  agregar('Exposición', exif.get(0x829a), 'exposicion');
  agregar('Apertura', exif.get(0x829d), 'apertura');
  agregar('ISO', exif.get(0x8827), 'iso');
  agregar('Distancia focal', exif.get(0x920a), 'focal');
  agregar('Orientación', ifd0.get(0x0112), 'orientacion');
  agregar('Software', ifd0.get(0x0131), 'software');

  let gps = null;
  if (gpsTags.size) {
    const lat = aGrados(gpsTags.get(2), gpsTags.get(1));
    const lon = aGrados(gpsTags.get(4), gpsTags.get(3));
    if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
      gps = { lat, lon };
    }
  }
  if (!campos.length && !gps) return null;
  return { campos, gps };
}

// Devuelve { campos: [{etiqueta, valor}], gps: {lat, lon} | null } o null si no hay EXIF legible.
export function parsearExif(buffer) {
  try {
    const v = new DataView(buffer);
    if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return null;
    let p = 2;
    while (p + 4 <= v.byteLength) {
      if (v.getUint8(p) !== 0xff) break;
      const marca = v.getUint8(p + 1);
      if (marca === 0xda || marca === 0xd9) break;
      const largo = v.getUint16(p + 2);
      if (marca === 0xe1 && largo >= 8 && texto(v, p + 4, 6) === 'Exif\0\0') {
        return leerTiff(v, p + 10);
      }
      p += 2 + largo;
    }
  } catch {
    /* archivo dañado: se trata como sin metadatos */
  }
  return null;
}

// Los metadatos están al inicio del archivo: basta leer los primeros bytes.
export async function leerExif(archivo) {
  try {
    return parsearExif(await archivo.slice(0, 262144).arrayBuffer());
  } catch {
    return null;
  }
}
