// Presets: conjuntos de ajustes con nombre. Los incluidos y los propios usan la misma forma.
//
// Nota: los límites de cada servicio cambian con el tiempo (sobre todo el de Discord).
// Por eso el usuario puede guardar sus propios presets con otros valores.

export const AJUSTES_BASE = {
  formato: 'image/webp',
  calidad: 85,
  modo: 'none',
  ancho: null,
  alto: null,
  proporcion: true,
  porcentaje: 50,
  lado: 1920,
  noAgrandar: true,
  objetivo: false,
  objetivoMb: 1
};

export const PRESETS_BASE = [
  { id: 'base:equilibrado', nombre: 'Equilibrado',
    ajustes: { formato: 'image/webp', calidad: 85, modo: 'none', objetivo: false } },
  { id: 'base:whatsapp', nombre: 'WhatsApp',
    ajustes: { formato: 'image/jpeg', calidad: 80, modo: 'lado', lado: 1600, noAgrandar: true, objetivo: false } },
  { id: 'base:web', nombre: 'Web',
    ajustes: { formato: 'image/webp', calidad: 80, modo: 'lado', lado: 1920, noAgrandar: true, objetivo: false } },
  { id: 'base:email', nombre: 'Email',
    ajustes: { formato: 'image/jpeg', calidad: 80, modo: 'lado', lado: 1600, noAgrandar: true, objetivo: true, objetivoMb: 1 } },
  { id: 'base:discord', nombre: 'Discord (10 MB)',
    ajustes: { formato: 'image/jpeg', calidad: 90, modo: 'none', objetivo: true, objetivoMb: 9.5 } }
];

export const normalizar = (parcial) => ({ ...AJUSTES_BASE, ...parcial });

// Reduce los ajustes a lo que realmente afecta al resultado (ignora lo que está oculto o inactivo).
function esencia(parcial) {
  const a = normalizar(parcial);
  return JSON.stringify({
    formato: a.formato,
    calidad: a.objetivo ? null : a.calidad,
    modo: a.modo,
    medida:
      a.modo === 'px' ? [a.ancho, a.alto, a.proporcion]
      : a.modo === 'porcentaje' ? a.porcentaje
      : a.modo === 'lado' ? a.lado
      : null,
    noAgrandar: a.modo === 'none' ? null : a.noAgrandar,
    objetivo: a.objetivo ? a.objetivoMb : null
  });
}

export const mismosAjustes = (a, b) => esencia(a) === esencia(b);

// Valida lo que viene de localStorage: solo claves conocidas y con el tipo correcto.
export function limpiarAjustes(obj) {
  if (!obj || typeof obj !== 'object') return null;
  const limpio = {};
  for (const [clave, defecto] of Object.entries(AJUSTES_BASE)) {
    const v = obj[clave];
    if (defecto === null) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) limpio[clave] = v;
    } else if (typeof v === typeof defecto && (typeof v !== 'number' || Number.isFinite(v))) {
      limpio[clave] = v;
    }
  }
  if (!['none', 'px', 'porcentaje', 'lado'].includes(limpio.modo)) limpio.modo = 'none';
  if (typeof obj.fondo === 'string' && /^#[0-9a-f]{6}$/i.test(obj.fondo)) limpio.fondo = obj.fondo;
  if (typeof obj.plantilla === 'string') limpio.plantilla = obj.plantilla.slice(0, 120);
  return limpio;
}

export function limpiarPresetsPropios(lista) {
  if (!Array.isArray(lista)) return [];
  const salida = [];
  for (const p of lista.slice(0, 20)) {
    const nombre = typeof p?.nombre === 'string' ? p.nombre.trim().slice(0, 30) : '';
    const ajustes = limpiarAjustes(p?.ajustes);
    if (nombre && ajustes) salida.push({ id: `propio:${nombre}`, nombre, propio: true, ajustes });
  }
  return salida;
}
