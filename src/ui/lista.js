// Galería de archivos del lote. Cada tarjeta se actualiza por separado (el progreso llega muy seguido).

const ETIQUETAS = {
  comparar: 'Comparar', convertir: 'Convertir', reintentar: 'Reintentar', cancelar: 'Cancelar', quitar: 'Quitar'
};

// alAccion(clave, item, valor): valor solo se usa con 'seleccionar' (true/false).
export function crearLista(ul, alAccion) {
  const filas = new Map();

  return {
    agregar(item) {
      const li = document.createElement('li');
      li.className = 'tarjeta';

      const seleccion = document.createElement('label');
      seleccion.className = 'seleccion';
      const caja = document.createElement('input');
      caja.type = 'checkbox';
      caja.setAttribute('aria-label', `Seleccionar ${item.archivo.name}`);
      caja.addEventListener('change', () => alAccion('seleccionar', item, caja.checked));
      seleccion.append(caja, ' Seleccionar');

      const miniatura = document.createElement('div');
      miniatura.className = 'miniatura';
      const img = document.createElement('img');
      img.alt = '';
      img.hidden = true;
      const marcador = document.createElement('span');
      marcador.textContent = '…';
      miniatura.append(img, marcador);

      const contenido = document.createElement('div');
      contenido.className = 'contenido';
      const nombre = document.createElement('div');
      nombre.className = 'nombre';
      nombre.textContent = item.archivo.name;
      const detalle = document.createElement('div');
      detalle.className = 'detalle';
      const gps = document.createElement('span');
      gps.className = 'insignia';
      gps.textContent = 'Con ubicación GPS';
      gps.title = 'La imagen original contiene ubicación GPS. La convertida no la conserva.';
      gps.hidden = true;
      contenido.append(nombre, detalle, gps);

      const barra = document.createElement('progress');
      barra.max = 1;
      barra.hidden = true;
      barra.setAttribute('aria-label', `Progreso de ${item.archivo.name}`);

      const acciones = document.createElement('div');
      acciones.className = 'acciones';
      const descarga = document.createElement('a');
      descarga.className = 'boton pequeno';
      descarga.textContent = 'Descargar';
      descarga.hidden = true;

      const botones = {};
      for (const clave of Object.keys(ETIQUETAS)) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'boton pequeno secundario';
        b.textContent = ETIQUETAS[clave];
        b.setAttribute('aria-label', `${ETIQUETAS[clave]} ${item.archivo.name}`);
        b.addEventListener('click', () => alAccion(clave, item));
        botones[clave] = b;
      }
      acciones.append(descarga, botones.comparar, botones.convertir, botones.reintentar, botones.cancelar, botones.quitar);

      li.append(seleccion, miniatura, contenido, barra, acciones);
      ul.append(li);
      filas.set(item.id, { li, caja, img, marcador, detalle, gps, descarga, botones, barra });
    },

    // vista: { detalle, estado, progreso (número o null), acciones: [..], url, nombreDescarga, seleccionada }
    actualizar(item, vista) {
      const f = filas.get(item.id);
      if (!f) return;
      f.li.dataset.estado = vista.estado;
      f.caja.checked = Boolean(vista.seleccionada);
      f.detalle.textContent = vista.detalle;
      f.barra.hidden = vista.progreso === null;
      if (vista.progreso !== null) f.barra.value = vista.progreso;
      for (const [clave, boton] of Object.entries(f.botones)) {
        boton.hidden = !vista.acciones.includes(clave);
      }
      const conDescarga = vista.acciones.includes('descargar') && vista.url;
      f.descarga.hidden = !conDescarga;
      if (conDescarga) {
        f.descarga.href = vista.url;
        f.descarga.download = vista.nombreDescarga;
        f.descarga.setAttribute('aria-label', `Descargar ${vista.nombreDescarga}`);
      } else {
        f.descarga.removeAttribute('href');
      }
    },

    fijarMiniatura(id, url) {
      const f = filas.get(id);
      if (!f) return;
      f.img.src = url;
      f.img.hidden = false;
      f.marcador.hidden = true;
    },

    fijarGps(id, tiene) {
      const f = filas.get(id);
      if (f) f.gps.hidden = !tiene;
    },

    // Con un solo archivo no hacen falta miniaturas: la vista previa grande ya está arriba.
    modoUnico(esUnico) {
      ul.classList.toggle('una', esUnico);
    },

    // Muestra solo las primeras `max` tarjetas (null = todas).
    limitar(max) {
      [...ul.children].forEach((li, i) => {
        li.hidden = max !== null && i >= max;
      });
    },

    quitar(id) {
      filas.get(id)?.li.remove();
      filas.delete(id);
    },

    vaciar() {
      ul.replaceChildren();
      filas.clear();
    }
  };
}
