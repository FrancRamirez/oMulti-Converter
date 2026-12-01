// Cola de trabajos con concurrencia limitada sobre un grupo de workers.
// No depende del DOM: se puede probar en Node con workers falsos.
//
import { MENSAJE_WORKER_CAIDO } from './errores.js';

// Eventos que emite (alEvento): inicio, progreso, listo, error, cancelado.
// Cancelar un trabajo en curso termina su worker (libera toda su memoria) y
// el siguiente trabajo arranca con un worker nuevo.

export class Cola {
  constructor({ concurrencia = 2, crearWorker, alEvento }) {
    this.max = concurrencia;
    this.crearWorker = crearWorker;
    this.alEvento = alEvento;
    this.pendientes = [];
    this.activos = new Map(); // id -> { worker }
    this.libres = [];
  }

  get ocupada() {
    return this.activos.size > 0 || this.pendientes.length > 0;
  }

  encolar(trabajo) {
    this.pendientes.push(trabajo);
    this._avanzar();
  }

  cancelar(id) {
    const i = this.pendientes.findIndex((t) => t.id === id);
    if (i >= 0) {
      this.pendientes.splice(i, 1);
      this.alEvento({ tipo: 'cancelado', id });
      this._revisarVacia();
      return true;
    }
    const activo = this.activos.get(id);
    if (activo) {
      this._descartar(activo.worker);
      this.activos.delete(id);
      this.alEvento({ tipo: 'cancelado', id });
      this._avanzar();
      return true;
    }
    return false;
  }

  cancelarTodo() {
    // Primero los pendientes, para que cancelar uno activo no arranque otro.
    for (const t of this.pendientes.splice(0)) this.alEvento({ tipo: 'cancelado', id: t.id });
    for (const id of [...this.activos.keys()]) this.cancelar(id);
    this._revisarVacia();
  }

  _avanzar() {
    while (this.activos.size < this.max && this.pendientes.length) {
      const trabajo = this.pendientes.shift();
      const worker = this.libres.pop() ?? this.crearWorker();
      this.activos.set(trabajo.id, { worker });
      worker.onmessage = (e) => this._mensaje(trabajo.id, worker, e.data);
      worker.onerror = (e) => this._falla(trabajo.id, worker, e?.message);
      this.alEvento({ tipo: 'inicio', id: trabajo.id });
      worker.postMessage({ id: trabajo.id, ...trabajo.payload });
    }
    this._revisarVacia();
  }

  _mensaje(id, worker, datos) {
    if (datos.progreso !== undefined) {
      this.alEvento({ tipo: 'progreso', id, valor: datos.progreso });
      return;
    }
    this.activos.delete(id);
    this.libres.push(worker);
    this.alEvento(datos.ok ? { tipo: 'listo', id, datos } : { tipo: 'error', id, error: datos.error });
    this._avanzar();
  }

  _falla(id, worker, mensaje) {
    // Un worker caído (por ejemplo, sin memoria) solo afecta a su archivo: el lote sigue.
    this._descartar(worker);
    this.activos.delete(id);
    this.alEvento({ tipo: 'error', id, error: MENSAJE_WORKER_CAIDO, detalle: mensaje });
    this._avanzar();
  }

  _descartar(worker) {
    worker.onmessage = null;
    worker.onerror = null;
    worker.terminate();
  }

  // Sin trabajo pendiente, se cierran los workers inactivos para liberar memoria.
  _revisarVacia() {
    if (this.activos.size === 0 && this.pendientes.length === 0) {
      for (const w of this.libres.splice(0)) w.terminate();
    }
  }
}
