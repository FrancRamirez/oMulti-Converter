import test from 'node:test';
import assert from 'node:assert/strict';
import { Cola } from '../src/core/queue.js';

class Falso {
  constructor(reg) { this.reg = reg; this.terminado = false; reg.push(this); }
  postMessage(m) {
    this.reg.activos++;
    this.reg.maxActivos = Math.max(this.reg.maxActivos, this.reg.activos);
    this.timer = setTimeout(() => {
      this.reg.activos--;
      if (m.archivo === 'malo') this.onerror?.({ message: 'boom' });
      else if (m.archivo === 'errorSuave') this.onmessage?.({ data: { id: m.id, ok: false, error: 'formato raro' } });
      else {
        this.onmessage?.({ data: { id: m.id, progreso: 0.5 } });
        this.onmessage?.({ data: { id: m.id, ok: true } });
      }
    }, 10);
  }
  terminate() { this.terminado = true; clearTimeout(this.timer); }
}
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const montar = (max) => {
  const reg = [];
  reg.activos = 0;
  reg.maxActivos = 0;
  const eventos = [];
  const cola = new Cola({ concurrencia: max, crearWorker: () => new Falso(reg), alEvento: (e) => eventos.push(e) });
  return { reg, eventos, cola };
};
const cuenta = (ev, tipo) => ev.filter((e) => e.tipo === tipo).length;

test('respeta la concurrencia y cierra los workers al vaciar', async () => {
  const { reg, eventos, cola } = montar(3);
  for (let i = 1; i <= 10; i++) cola.encolar({ id: i, payload: { archivo: 'ok' } });
  await esperar(150);
  assert.ok(reg.maxActivos <= 3);
  assert.equal(cuenta(eventos, 'listo'), 10);
  assert.ok(reg.every((w) => w.terminado));
  assert.ok(reg.length <= 3, 'se reutilizan workers');
});

test('un error no detiene el lote', async () => {
  const { eventos, cola } = montar(2);
  ['ok', 'malo', 'errorSuave', 'ok', 'ok'].forEach((a, i) => cola.encolar({ id: i + 1, payload: { archivo: a } }));
  await esperar(150);
  assert.deepEqual([cuenta(eventos, 'listo'), cuenta(eventos, 'error')], [3, 2]);
  assert.match(eventos.find((e) => e.id === 2 && e.tipo === 'error').error, /procesador se detuvo/);
});

test('cancelar un pendiente y uno en curso', async () => {
  const { eventos, cola } = montar(1);
  [1, 2, 3].forEach((i) => cola.encolar({ id: i, payload: { archivo: 'ok' } }));
  cola.cancelar(2);
  cola.cancelar(1);
  await esperar(100);
  assert.equal(cuenta(eventos, 'cancelado'), 2);
  assert.deepEqual(eventos.filter((e) => e.tipo === 'listo').map((e) => e.id), [3]);
});

test('cancelar todo deja la cola vacía y sin workers', async () => {
  const { eventos, cola, reg } = montar(2);
  for (let i = 1; i <= 6; i++) cola.encolar({ id: i, payload: { archivo: 'ok' } });
  cola.cancelarTodo();
  await esperar(50);
  assert.equal(cuenta(eventos, 'cancelado'), 6);
  assert.equal(cuenta(eventos, 'listo'), 0);
  assert.equal(cola.ocupada, false);
  assert.ok(reg.every((w) => w.terminado));
});
