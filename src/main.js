import { detectarFormatos } from './core/capabilities.js';
import { Cola } from './core/queue.js';
import { guardarZip } from './core/zip.js';
import { formatearBytes, nombreSinExtension } from './core/format.js';
import { nombreSalida } from './core/nombres.js';
import { leerExif } from './core/exif.js';
import { pistaFormato } from './core/errores.js';
import { crearMiniatura } from './core/miniatura.js';
import { almacen } from './core/almacen.js';
import {
  PRESETS_BASE, normalizar, mismosAjustes, limpiarPresetsPropios
} from './core/presets.js';
import { iniciarDropzone } from './ui/dropzone.js';
import { crearLista } from './ui/lista.js';
import { crearComparador } from './ui/comparador.js';

const $ = (id) => document.getElementById(id);
const el = {
  tema: $('tema'), zona: $('zona'), input: $('input-archivo'), aviso: $('aviso'), editor: $('editor'),
  marco: $('marco'), compUnico: $('comp-unico'), datosOriginal: $('datos-original'),
  exif: $('exif'), exifContenido: $('exif-contenido'),
  convertirTodo: $('convertir-todo'), convertirSeleccion: $('convertir-seleccion'),
  seleccionarTodas: $('seleccionar-todas'), cancelarTodo: $('cancelar-todo'),
  descargarZip: $('descargar-zip'), limpiar: $('limpiar'), resumen: $('resumen'),
  lista: $('lista'), alternarLista: $('alternar-lista'),
  modoSimple: $('modo-simple'), modoAvanzado: $('modo-avanzado'),
  presets: $('presets'), panelAvanzado: $('panel-avanzado'),
  formato: $('formato'), calidad: $('calidad'), calidadValor: $('calidad-valor'), calidadFila: $('calidad-fila'),
  fondo: $('fondo'), fondoFila: $('fondo-fila'),
  modo: $('modo'), filaPx: $('fila-px'), ancho: $('ancho'), alto: $('alto'),
  filaProporcion: $('fila-proporcion'), proporcion: $('proporcion'), notaProporcion: $('nota-proporcion'),
  filaPorcentaje: $('fila-porcentaje'), porcentaje: $('porcentaje'),
  filaLado: $('fila-lado'), lado: $('lado'),
  filaNoAgrandar: $('fila-no-agrandar'), noAgrandar: $('no-agrandar'),
  objetivoActivar: $('objetivo-activar'), filaObjetivo: $('fila-objetivo'),
  objetivoMb: $('objetivo-mb'), objetivoNota: $('objetivo-nota'),
  plantilla: $('plantilla'), plantillaEjemplo: $('plantilla-ejemplo'),
  presetNombre: $('preset-nombre'), presetGuardar: $('preset-guardar'),
  dialogo: $('dialogo'), dialogoTitulo: $('dialogo-titulo'), compDialogo: $('comp-dialogo'),
  cerrarDialogo: $('cerrar-dialogo')
};

// 2 o 3 conversiones a la vez: más no acelera y sí multiplica el uso de memoria.
const CONCURRENCIA = (navigator.hardwareConcurrency ?? 4) >= 4 ? 3 : 2;
// Con más tarjetas que este límite, la galería muestra solo las primeras hasta que se pida ver todas.
const LIMITE_VISIBLE = 6;

let formatos = [];
let items = [];
let contadorItems = 0;
let contadorTrabajos = 0;
const trabajos = new Map(); // id de trabajo -> item
let origen = { ancho: 0, alto: 0 }; // solo con un archivo: dimensiones con orientación EXIF
let itemEnVista = null;
let urlVista = null;
let urlDialogo = null;
let temporizador = null;
let expandida = false;
let presetsPropios = [];

const cola = new Cola({
  concurrencia: CONCURRENCIA,
  crearWorker: () => new Worker(new URL('./workers/image.worker.js', import.meta.url), { type: 'module' }),
  alEvento: alEventoCola
});
const lista = crearLista(el.lista, alAccionFila);
const compUnico = crearComparador(el.compUnico, 'Comparar original y convertida: mueve el divisor');
const compDialogo = crearComparador(el.compDialogo, 'Comparar original y convertida: mueve el divisor');

const mostrarAviso = (texto) => {
  el.aviso.textContent = texto;
  el.aviso.hidden = !texto;
};
const formatoActual = () => formatos.find((f) => f.mime === el.formato.value);
const fechaHoy = () => new Date().toISOString().slice(0, 10);

// ---------- Tema ----------

const TEMAS = ['auto', 'claro', 'oscuro'];
const NOMBRE_TEMA = { auto: 'automático', claro: 'claro', oscuro: 'oscuro' };
let temaActual = 'auto';

function aplicarTema(tema) {
  temaActual = tema;
  if (tema === 'auto') delete document.documentElement.dataset.tema;
  else document.documentElement.dataset.tema = tema;
  el.tema.textContent = `Tema: ${NOMBRE_TEMA[tema]}`;
  el.tema.title = 'Cambiar entre automático (según tu sistema), claro y oscuro';
  almacen.guardar('tema', tema);
}

const temaGuardado = almacen.leer('tema', 'auto');
aplicarTema(TEMAS.includes(temaGuardado) ? temaGuardado : 'auto');
el.tema.addEventListener('click', () => aplicarTema(TEMAS[(TEMAS.indexOf(temaActual) + 1) % TEMAS.length]));

// ---------- Ajustes ----------

function actualizarControles() {
  const f = formatoActual();
  const objetivo = el.objetivoActivar.checked && f?.conCalidad;
  const modo = el.modo.value;

  el.calidadValor.textContent = `${el.calidad.value}%`;
  el.calidadFila.hidden = !f?.conCalidad || objetivo;
  el.fondoFila.hidden = f?.mime !== 'image/jpeg';

  el.filaPx.hidden = modo !== 'px';
  el.filaProporcion.hidden = modo !== 'px';
  el.notaProporcion.hidden = !(modo === 'px' && el.proporcion.checked);
  el.filaPorcentaje.hidden = modo !== 'porcentaje';
  el.filaLado.hidden = modo !== 'lado';
  el.filaNoAgrandar.hidden = modo === 'none';

  el.filaObjetivo.hidden = !el.objetivoActivar.checked || !f?.conCalidad;
  el.objetivoNota.hidden = !(el.objetivoActivar.checked && f && !f.conCalidad);
}

// Lee y valida todas las opciones. Devuelve { error } o { datos }.
function leerOpciones() {
  const f = formatoActual();
  const positivo = (input) => {
    const v = Number(input.value);
    return Number.isFinite(v) && v > 0 ? v : null;
  };

  const redimension = { modo: el.modo.value, noAgrandar: el.noAgrandar.checked };
  if (redimension.modo === 'px') {
    redimension.ancho = positivo(el.ancho);
    redimension.alto = positivo(el.alto);
    redimension.mantener = el.proporcion.checked;
    if (!redimension.ancho || !redimension.alto) return { error: 'Escribe un ancho y un alto mayores que 0.' };
  } else if (redimension.modo === 'porcentaje') {
    redimension.porcentaje = positivo(el.porcentaje);
    if (!redimension.porcentaje) return { error: 'Escribe un porcentaje mayor que 0.' };
  } else if (redimension.modo === 'lado') {
    redimension.lado = positivo(el.lado);
    if (!redimension.lado) return { error: 'Escribe un lado mayor que 0.' };
  }

  let objetivoBytes;
  if (el.objetivoActivar.checked && f.conCalidad) {
    const mb = positivo(el.objetivoMb);
    if (!mb) return { error: 'Escribe un peso máximo mayor que 0.' };
    objetivoBytes = Math.round(mb * 1024 * 1024);
  }

  return {
    datos: {
      mime: f.mime,
      calidad: f.conCalidad ? Number(el.calidad.value) / 100 : undefined,
      redimension,
      fondo: el.fondo.value,
      objetivoBytes
    }
  };
}

const claveActual = () => {
  const { datos } = leerOpciones();
  return datos ? JSON.stringify(datos) : null;
};

// Foto de los ajustes tal como están en pantalla (para comparar con presets y para guardar uno propio).
function ajustesActuales() {
  const num = (input) => (Number(input.value) > 0 ? Number(input.value) : null);
  return {
    formato: el.formato.value,
    calidad: Number(el.calidad.value),
    modo: el.modo.value,
    ancho: num(el.ancho),
    alto: num(el.alto),
    proporcion: el.proporcion.checked,
    porcentaje: num(el.porcentaje) ?? 50,
    lado: num(el.lado) ?? 1920,
    noAgrandar: el.noAgrandar.checked,
    objetivo: el.objetivoActivar.checked,
    objetivoMb: num(el.objetivoMb) ?? 1,
    fondo: el.fondo.value,
    plantilla: el.plantilla.value
  };
}

function aplicarAjustes(parcial) {
  const a = normalizar(parcial);
  const f = formatos.find((x) => x.mime === a.formato) ?? formatoActual();
  el.formato.value = f.mime;
  el.calidad.value = a.calidad;
  el.modo.value = a.modo;
  if (a.ancho) el.ancho.value = a.ancho;
  if (a.alto) el.alto.value = a.alto;
  el.proporcion.checked = a.proporcion;
  el.porcentaje.value = a.porcentaje;
  el.lado.value = a.lado;
  el.noAgrandar.checked = a.noAgrandar;
  el.objetivoActivar.checked = a.objetivo;
  el.objetivoMb.value = a.objetivoMb;
  if (parcial.fondo) el.fondo.value = parcial.fondo;
  if (typeof parcial.plantilla === 'string') {
    el.plantilla.value = parcial.plantilla;
    almacen.guardar('plantilla', el.plantilla.value);
  }
}

// Con proporción y un solo archivo, al cambiar un lado se recalcula el otro.
function sincronizarPx(cambio) {
  if (items.length !== 1 || !el.proporcion.checked || !origen.ancho) return;
  const razon = origen.ancho / origen.alto;
  if (cambio === 'ancho') {
    const w = Number(el.ancho.value);
    if (w > 0) el.alto.value = Math.max(1, Math.round(w / razon));
  } else {
    const h = Number(el.alto.value);
    if (h > 0) el.ancho.value = Math.max(1, Math.round(h * razon));
  }
}

// ---------- Presets y modo ----------

function todosLosPresets() {
  return [...PRESETS_BASE, ...presetsPropios];
}

function renderizarPresets() {
  const nodos = todosLosPresets().map((p) => {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'chip';
    boton.textContent = p.nombre;
    boton.dataset.id = p.id;
    boton.setAttribute('aria-pressed', 'false');
    boton.addEventListener('click', () => {
      aplicarAjustes(p.ajustes);
      alCambiarAjustes();
    });
    if (!p.propio) return boton;

    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'chip-x';
    x.textContent = '×';
    x.setAttribute('aria-label', `Eliminar preset ${p.nombre}`);
    x.addEventListener('click', () => {
      presetsPropios = presetsPropios.filter((q) => q.id !== p.id);
      almacen.guardar('presets', presetsPropios);
      renderizarPresets();
    });
    const grupo = document.createElement('span');
    grupo.className = 'chip-grupo';
    grupo.append(boton, x);
    return grupo;
  });
  el.presets.replaceChildren(...nodos);
  marcarPresetActivo();
}

// Marca el preset cuyo contenido coincide con los ajustes actuales (sin reconstruir los botones).
function marcarPresetActivo() {
  const actual = ajustesActuales();
  const porId = new Map(todosLosPresets().map((p) => [p.id, p]));
  el.presets.querySelectorAll('button.chip').forEach((b) => {
    const p = porId.get(b.dataset.id);
    b.setAttribute('aria-pressed', String(Boolean(p) && mismosAjustes(actual, p.ajustes)));
  });
}

function guardarPresetPropio() {
  const nombre = el.presetNombre.value.trim().slice(0, 30);
  if (!nombre) {
    mostrarAviso('Escribe un nombre para el preset.');
    return;
  }
  if (PRESETS_BASE.some((p) => p.nombre.toLowerCase() === nombre.toLowerCase())) {
    mostrarAviso('Ese nombre ya lo usa un preset incluido. Elige otro.');
    return;
  }
  const resto = presetsPropios.filter((p) => p.nombre.toLowerCase() !== nombre.toLowerCase());
  if (resto.length >= 20) {
    mostrarAviso('Ya tienes 20 presets propios. Elimina alguno para guardar otro.');
    return;
  }
  presetsPropios = [...resto, { id: `propio:${nombre}`, nombre, propio: true, ajustes: ajustesActuales() }];
  const guardado = almacen.guardar('presets', presetsPropios);
  renderizarPresets();
  el.presetNombre.value = '';
  mostrarAviso(
    guardado
      ? `Preset «${nombre}» guardado en este navegador.`
      : `Preset «${nombre}» creado, pero este navegador no permite guardarlo: se perderá al cerrar la pestaña.`
  );
}

function fijarModoUI(m) {
  el.panelAvanzado.hidden = m !== 'avanzado';
  el.modoSimple.setAttribute('aria-pressed', String(m === 'simple'));
  el.modoAvanzado.setAttribute('aria-pressed', String(m === 'avanzado'));
  almacen.guardar('modo', m);
}

function actualizarEjemploPlantilla() {
  const f = formatoActual();
  const ejemplo = nombreSalida(el.plantilla.value, {
    nombre: 'foto', ancho: 1600, alto: 1200, ext: f?.ext ?? 'jpg', indice: 1, fecha: fechaHoy()
  });
  el.plantillaEjemplo.textContent = `Ejemplo: ${ejemplo}`;
}

// ---------- Trabajos ----------

function liberarUrl(item) {
  if (item.url) URL.revokeObjectURL(item.url);
  item.url = null;
}

function iniciarProcesos(lote) {
  const { error, datos } = leerOpciones();
  if (error) {
    mostrarAviso(error);
    return;
  }
  mostrarAviso('');
  const clave = JSON.stringify(datos);
  const ext = formatoActual().ext;

  for (const item of lote) {
    if (item.trabajo) cola.cancelar(item.trabajo); // emite "cancelado" con el id viejo
    liberarUrl(item);
    item.blob = null;
    item.resultado = null;
    item.clave = clave;
    item.ext = ext;
    item.estado = 'en cola';
    item.progreso = 0;
    item.trabajo = ++contadorTrabajos;
    trabajos.set(item.trabajo, item);
    cola.encolar({ id: item.trabajo, payload: { archivo: item.archivo, ...datos } });
    refrescarFila(item);
  }
  refrescarGeneral();
}

function alEventoCola(ev) {
  const item = trabajos.get(ev.id);
  if (!item || item.trabajo !== ev.id) {
    trabajos.delete(ev.id);
    return;
  }
  switch (ev.tipo) {
    case 'inicio':
      item.estado = 'procesando';
      item.progreso = 0;
      break;
    case 'progreso':
      item.progreso = ev.valor;
      break;
    case 'listo': {
      const d = ev.datos;
      item.estado = 'listo';
      item.blob = d.blob;
      item.resultado = {
        ancho: d.ancho, alto: d.alto, origen: d.origen,
        calidadUsada: d.calidadUsada, alcanzado: d.alcanzado, peso: d.blob.size
      };
      item.url = URL.createObjectURL(d.blob);
      item.progreso = 1;
      break;
    }
    case 'error':
      item.estado = 'error';
      item.mensaje = ev.error.startsWith('No se pudo leer')
        ? ev.error + pistaFormato(item.archivo.name, item.archivo.type)
        : ev.error;
      break;
    case 'cancelado':
      item.estado = 'cancelado';
      break;
  }
  // Solo los eventos finales cierran el trabajo; inicio y progreso lo mantienen registrado.
  if (ev.tipo === 'listo' || ev.tipo === 'error' || ev.tipo === 'cancelado') trabajos.delete(ev.id);
  refrescarFila(item);
  if (ev.tipo !== 'progreso') refrescarGeneral();
}

// ---------- Presentación ----------

const estaVigente = (item, clave) => item.estado === 'listo' && item.clave === clave;
const enCurso = (item) => item.estado === 'en cola' || item.estado === 'procesando';

function textoCambio(original, final) {
  const diff = Math.round((1 - final / original) * 100);
  return diff >= 0 ? `${diff}% menos` : `${Math.abs(diff)}% más`;
}

function nombreDescarga(item) {
  const r = item.resultado;
  return nombreSalida(el.plantilla.value, {
    nombre: nombreSinExtension(item.archivo.name),
    ancho: r.ancho, alto: r.alto, ext: item.ext,
    indice: items.indexOf(item) + 1, fecha: fechaHoy()
  });
}

function vistaDe(item, clave) {
  const base = { progreso: null, url: null, nombreDescarga: '', seleccionada: Boolean(item.seleccionada) };
  const unico = items.length === 1;
  switch (item.estado) {
    case 'nuevo':
      return { ...base, estado: 'nuevo', detalle: `En espera · ${formatearBytes(item.archivo.size)}`, acciones: ['convertir', 'quitar'] };
    case 'en cola':
      return { ...base, estado: 'en cola', detalle: 'En cola', acciones: ['cancelar'] };
    case 'procesando':
      return { ...base, estado: 'procesando', detalle: 'Convirtiendo…', progreso: item.progreso, acciones: ['cancelar'] };
    case 'cancelado':
      return { ...base, estado: 'cancelado', detalle: 'Cancelado', acciones: ['reintentar', 'quitar'] };
    case 'error':
      return { ...base, estado: 'error', detalle: `Error: ${item.mensaje}`, acciones: ['reintentar', 'quitar'] };
    case 'listo': {
      const r = item.resultado;
      let detalle =
        `${r.origen.ancho} × ${r.origen.alto} → ${r.ancho} × ${r.alto} px · ` +
        `${formatearBytes(item.archivo.size)} → ${formatearBytes(r.peso)} (${textoCambio(item.archivo.size, r.peso)})`;
      const objetivo = item.clave && JSON.parse(item.clave).objetivoBytes;
      if (objetivo && r.alcanzado) detalle += ` · calidad ${Math.round(r.calidadUsada * 100)}%`;
      if (objetivo && !r.alcanzado) detalle += ' · no se alcanzó el peso pedido; reduce el tamaño';
      const vigente = item.clave === clave;
      if (!vigente) detalle = `Desactualizado (otros ajustes) · ${detalle}`;
      const acciones = ['descargar'];
      if (!unico) acciones.push('comparar');
      if (!vigente) acciones.push('reintentar');
      acciones.push('quitar');
      return {
        ...base,
        estado: vigente ? 'listo' : 'desactualizado',
        detalle,
        url: item.url,
        nombreDescarga: nombreDescarga(item),
        acciones
      };
    }
  }
}

function refrescarFila(item) {
  lista.actualizar(item, vistaDe(item, claveActual()));
  if (items.length === 1 && items[0] === item) actualizarComparadorUnico();
}

function actualizarComparadorUnico() {
  const unico = items.length === 1 ? items[0] : null;
  compUnico.fijarDespues(unico?.estado === 'listo' ? unico.url : null);
}

function aplicarLimite() {
  const exceso = items.length > LIMITE_VISIBLE;
  lista.limitar(exceso && !expandida ? LIMITE_VISIBLE : null);
  el.alternarLista.hidden = !exceso;
  el.alternarLista.textContent = expandida ? 'Mostrar menos' : `Mostrar todas (${items.length})`;
  el.alternarLista.setAttribute('aria-expanded', String(expandida));
}

// Con selección, el ZIP lleva solo las seleccionadas ya convertidas; sin selección, todas las convertidas.
function listosParaZip(clave) {
  const seleccionadas = items.filter((i) => i.seleccionada);
  return (seleccionadas.length ? seleccionadas : items).filter((i) => estaVigente(i, clave));
}

function refrescarGeneral() {
  const clave = claveActual();
  items.forEach((item) => refrescarFila(item));

  const total = items.length;
  const listos = items.filter((i) => estaVigente(i, clave));
  const errores = items.filter((i) => i.estado === 'error').length;
  const desactualizados = items.filter((i) => i.estado === 'listo' && i.clave !== clave).length;
  const activos = items.filter(enCurso).length;
  const hayTrabajo = items.some((i) => !estaVigente(i, clave) && !enCurso(i));
  const conGps = items.filter((i) => i.exif?.gps).length;

  const partes = [];
  if (total) partes.push(`${listos.length} de ${total} listos`);
  if (activos) partes.push(`${activos} en proceso`);
  if (errores) partes.push(`${errores} con error`);
  if (desactualizados) partes.push(`${desactualizados} desactualizados`);
  if (listos.length > 1) {
    const orig = listos.reduce((a, i) => a + i.archivo.size, 0);
    const fin = listos.reduce((a, i) => a + i.resultado.peso, 0);
    partes.push(`${formatearBytes(orig)} → ${formatearBytes(fin)} (${textoCambio(orig, fin)})`);
  }
  if (conGps) partes.push(`${conGps} con ubicación GPS (no se conserva al convertir)`);
  el.resumen.textContent = partes.join(' · ');

  const seleccionadas = items.filter((i) => i.seleccionada);
  const seleccionPorConvertir = seleccionadas.filter((i) => !estaVigente(i, clave) && !enCurso(i));
  const paraZip = listosParaZip(clave);

  el.convertirTodo.hidden = total <= 1;
  el.convertirTodo.disabled = !hayTrabajo;
  el.convertirSeleccion.hidden = seleccionadas.length === 0;
  el.convertirSeleccion.disabled = seleccionPorConvertir.length === 0;
  el.convertirSeleccion.textContent = `Convertir seleccionadas (${seleccionadas.length})`;
  el.seleccionarTodas.hidden = total <= 1;
  el.seleccionarTodas.textContent = seleccionadas.length === total ? 'Quitar selección' : 'Seleccionar todas';
  el.cancelarTodo.hidden = activos === 0;
  el.descargarZip.hidden = paraZip.length < 2;
  el.descargarZip.textContent = seleccionadas.length
    ? `Descargar ZIP (${paraZip.length} seleccionadas)`
    : `Descargar ZIP (${paraZip.length})`;
  el.limpiar.hidden = total === 0;
  actualizarEjemploPlantilla();
}

// Panel de metadatos (un solo archivo). Se construye con textContent: nada de HTML externo.
function actualizarExifUnico() {
  const unico = items.length === 1 ? items[0] : null;
  el.exif.hidden = !unico || unico.exif === undefined;
  if (el.exif.hidden) return;

  const nodos = [];
  const info = unico.exif;
  if (info?.campos.length || info?.gps) {
    const dl = document.createElement('dl');
    for (const { etiqueta, valor } of info.campos) {
      const dt = document.createElement('dt');
      dt.textContent = etiqueta;
      const dd = document.createElement('dd');
      dd.textContent = valor;
      dl.append(dt, dd);
    }
    if (info.gps) {
      const dt = document.createElement('dt');
      dt.textContent = 'Ubicación GPS';
      const dd = document.createElement('dd');
      dd.className = 'aviso-gps';
      dd.textContent = `${info.gps.lat.toFixed(5)}, ${info.gps.lon.toFixed(5)}`;
      dl.append(dt, dd);
    }
    nodos.push(dl);
  } else {
    const p = document.createElement('p');
    p.textContent = 'No se encontraron metadatos EXIF legibles (solo se leen en JPEG).';
    nodos.push(p);
  }
  const nota = document.createElement('p');
  nota.textContent =
    'La imagen convertida no conserva estos metadatos: al procesarla se elimina el EXIF, incluida la ubicación GPS.';
  nodos.push(nota);
  el.exifContenido.replaceChildren(...nodos);
}

function alAccionFila(accion, item, valor) {
  if (accion === 'cancelar') cola.cancelar(item.trabajo);
  else if (accion === 'convertir' || accion === 'reintentar') iniciarProcesos([item]);
  else if (accion === 'seleccionar') {
    item.seleccionada = Boolean(valor);
    refrescarGeneral();
  }
  else if (accion === 'quitar') quitarItem(item);
  else if (accion === 'comparar') abrirComparacion(item);
}

function abrirComparacion(item) {
  if (item.estado !== 'listo' || !item.url) return;
  urlDialogo = URL.createObjectURL(item.archivo);
  compDialogo.fijarAntes(urlDialogo);
  compDialogo.fijarDespues(item.url);
  el.dialogoTitulo.textContent = item.archivo.name;
  el.dialogo.showModal();
}

function liberarItem(item) {
  liberarUrl(item);
  if (item.miniatura) URL.revokeObjectURL(item.miniatura);
  item.miniatura = null;
  item.blob = null;
}

function quitarItem(item) {
  if (item.trabajo) cola.cancelar(item.trabajo);
  trabajos.delete(item.trabajo);
  liberarItem(item);
  lista.quitar(item.id);
  items = items.filter((i) => i !== item);
  alCambiarLista();
  // El botón que se pulsó desaparece: el foco pasa al resumen (o a la zona de carga si ya no queda nada).
  (items.length ? el.resumen : el.zona).focus();
}

function limpiarTodo() {
  cola.cancelarTodo();
  items.forEach(liberarItem);
  trabajos.clear();
  items = [];
  lista.vaciar();
  mostrarAviso('');
  alCambiarLista();
  el.zona.focus();
}

// Con un solo archivo se muestra la vista previa grande y se convierte en vivo.
async function actualizarVistaUnica() {
  const unico = items.length === 1 ? items[0] : null;
  if (unico === itemEnVista) return;
  itemEnVista = unico;
  if (urlVista) URL.revokeObjectURL(urlVista);
  urlVista = null;
  compUnico.fijarAntes(null);
  compUnico.fijarDespues(null);
  el.marco.hidden = true;
  if (!unico) return;

  urlVista = URL.createObjectURL(unico.archivo);
  compUnico.fijarAntes(urlVista);
  try {
    await compUnico.imgAntes.decode(); // naturalWidth/Height ya respetan la orientación EXIF
  } catch {
    return; // el worker informará el error en la tarjeta
  }
  if (itemEnVista !== unico) return;
  origen = { ancho: compUnico.imgAntes.naturalWidth, alto: compUnico.imgAntes.naturalHeight };
  el.ancho.value = origen.ancho;
  el.alto.value = origen.alto;
  el.datosOriginal.textContent = `${origen.ancho} × ${origen.alto} px · ${formatearBytes(unico.archivo.size)}`;
  el.marco.hidden = false;
  actualizarComparadorUnico();
}

function generarMiniaturas() {
  if (items.length < 2) return;
  for (const item of items) {
    if (item.miniatura || item.miniaturaPedida) continue;
    item.miniaturaPedida = true;
    crearMiniatura(item.archivo, () => !items.includes(item)).then((blob) => {
      if (!blob || !items.includes(item)) return;
      item.miniatura = URL.createObjectURL(blob);
      lista.fijarMiniatura(item.id, item.miniatura);
    });
  }
}

function alCambiarLista() {
  el.editor.hidden = items.length === 0;
  el.zona.classList.toggle('compacta', items.length > 0);
  lista.modoUnico(items.length === 1);
  actualizarVistaUnica();
  actualizarExifUnico();
  generarMiniaturas();
  aplicarLimite();
  refrescarGeneral();
  // Un solo archivo sin convertir se convierte en vivo.
  if (items.length === 1 && items[0].estado === 'nuevo') iniciarProcesos(items);
}

// ---------- Eventos ----------

function alRecibir(imagenes, total) {
  const ignorados = total - imagenes.length;
  if (!imagenes.length) {
    mostrarAviso('Ese archivo no es una imagen. Prueba con JPEG, PNG o WebP.');
    return;
  }
  for (const archivo of imagenes) {
    const item = {
      id: ++contadorItems, archivo, estado: 'nuevo', progreso: 0, trabajo: null,
      clave: null, ext: null, seleccionada: false, exif: undefined, miniatura: null, miniaturaPedida: false
    };
    items.push(item);
    lista.agregar(item);
    leerExif(archivo).then((info) => {
      if (!items.includes(item)) return;
      item.exif = info;
      lista.fijarGps(item.id, Boolean(info?.gps));
      actualizarExifUnico();
      refrescarGeneral();
    });
  }
  const avisos = [];
  if (ignorados) avisos.push(`Se ignoraron ${ignorados} archivo(s) que no son imágenes.`);
  if (items.length > 1) avisos.push('Con varios archivos, pulsa «Convertir todo» para empezar.');
  mostrarAviso(avisos.join(' '));
  alCambiarLista();
}

// Cambios de ajustes: un archivo se reconvierte en vivo; varios se marcan como desactualizados.
function alCambiarAjustes() {
  actualizarControles();
  marcarPresetActivo();
  if (items.length === 1) {
    clearTimeout(temporizador);
    temporizador = setTimeout(() => iniciarProcesos(items), 250);
  } else {
    refrescarGeneral();
  }
}

async function descargarZip() {
  const listos = listosParaZip(claveActual());
  if (listos.length < 2) return;
  el.descargarZip.disabled = true;
  try {
    await guardarZip(
      listos.map((i) => ({ nombre: nombreDescarga(i), blob: i.blob })),
      `imagenes_${fechaHoy()}.zip`
    );
  } catch (err) {
    if (err?.name !== 'AbortError') mostrarAviso(`No se pudo crear el ZIP: ${err?.message ?? 'error desconocido'}`);
  } finally {
    el.descargarZip.disabled = false;
  }
}

async function iniciar() {
  formatos = await detectarFormatos();
  if (!formatos.length) {
    mostrarAviso('Tu navegador no soporta las funciones necesarias (OffscreenCanvas).');
    el.zona.hidden = true;
    return;
  }
  el.formato.replaceChildren(...formatos.map((f) => new Option(f.etiqueta, f.mime)));
  const webp = formatos.find((f) => f.mime === 'image/webp');
  if (webp) el.formato.value = webp.mime;
  const inicial = formatoActual();
  if (inicial?.calidadDefecto) el.calidad.value = inicial.calidadDefecto;

  // Preferencias guardadas en este navegador.
  presetsPropios = limpiarPresetsPropios(almacen.leer('presets', []));
  const plantillaGuardada = almacen.leer('plantilla', null);
  if (typeof plantillaGuardada === 'string') el.plantilla.value = plantillaGuardada.slice(0, 120);
  fijarModoUI(almacen.leer('modo', 'simple') === 'avanzado' ? 'avanzado' : 'simple');

  actualizarControles();
  renderizarPresets();
  actualizarEjemploPlantilla();

  el.formato.addEventListener('change', () => {
    const f = formatoActual();
    if (f?.calidadDefecto) el.calidad.value = f.calidadDefecto;
    alCambiarAjustes();
  });
  [el.calidad, el.fondo, el.modo, el.porcentaje, el.lado, el.noAgrandar,
   el.proporcion, el.objetivoActivar, el.objetivoMb].forEach((c) =>
    c.addEventListener('input', alCambiarAjustes)
  );
  el.ancho.addEventListener('input', () => { sincronizarPx('ancho'); alCambiarAjustes(); });
  el.alto.addEventListener('input', () => { sincronizarPx('alto'); alCambiarAjustes(); });
  el.proporcion.addEventListener('change', () => sincronizarPx('ancho'));

  // La plantilla solo cambia los nombres de descarga: no obliga a reconvertir.
  el.plantilla.addEventListener('input', () => {
    almacen.guardar('plantilla', el.plantilla.value);
    refrescarGeneral();
  });

  el.modoSimple.addEventListener('click', () => fijarModoUI('simple'));
  el.modoAvanzado.addEventListener('click', () => fijarModoUI('avanzado'));
  el.presetGuardar.addEventListener('click', guardarPresetPropio);
  el.presetNombre.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') guardarPresetPropio();
  });

  el.alternarLista.addEventListener('click', () => {
    expandida = !expandida;
    aplicarLimite();
  });
  el.convertirTodo.addEventListener('click', () => {
    const clave = claveActual();
    iniciarProcesos(items.filter((i) => !estaVigente(i, clave) && !enCurso(i)));
  });
  el.convertirSeleccion.addEventListener('click', () => {
    const clave = claveActual();
    iniciarProcesos(items.filter((i) => i.seleccionada && !estaVigente(i, clave) && !enCurso(i)));
  });
  el.seleccionarTodas.addEventListener('click', () => {
    const marcar = !items.every((i) => i.seleccionada);
    items.forEach((i) => { i.seleccionada = marcar; });
    refrescarGeneral();
  });
  el.cancelarTodo.addEventListener('click', () => cola.cancelarTodo());
  el.descargarZip.addEventListener('click', descargarZip);
  el.limpiar.addEventListener('click', limpiarTodo);

  el.cerrarDialogo.addEventListener('click', () => el.dialogo.close());
  el.dialogo.addEventListener('click', (e) => {
    if (e.target === el.dialogo) el.dialogo.close(); // clic en el fondo
  });
  el.dialogo.addEventListener('close', () => {
    if (urlDialogo) URL.revokeObjectURL(urlDialogo);
    urlDialogo = null;
    compDialogo.fijarAntes(null);
    compDialogo.fijarDespues(null);
  });

  iniciarDropzone({ zona: el.zona, input: el.input, alRecibir });
}

iniciar();
