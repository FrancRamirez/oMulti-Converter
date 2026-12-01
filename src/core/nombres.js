// Plantilla de nombres de archivo. Variables: {nombre} {ancho} {alto} {ext} {n} {fecha}
const ILEGALES = /[\\/:*?"<>|\u0000-\u001f]/g;
const MAX_LARGO = 150;

export function nombreSalida(plantilla, { nombre, ancho, alto, ext, indice, fecha }) {
  const base = (plantilla ?? '').trim() || '{nombre}.{ext}';
  const valores = { nombre, ancho, alto, ext, n: indice, fecha };

  let s = base.replace(/\{(\w+)\}/g, (completo, clave) => valores[clave] ?? completo);
  s = s.replace(ILEGALES, '_').replace(/^[\s.]+|[\s]+$/g, '');
  if (!s) s = `${nombre}`.replace(ILEGALES, '_') || 'imagen';

  const sufijo = `.${ext}`;
  if (!s.toLowerCase().endsWith(sufijo.toLowerCase())) s += sufijo;

  if (s.length > MAX_LARGO) s = s.slice(0, MAX_LARGO - sufijo.length) + sufijo;
  return s;
}
