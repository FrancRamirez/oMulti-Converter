import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS_BASE, mismosAjustes, limpiarAjustes, limpiarPresetsPropios, normalizar } from '../src/core/presets.js';

test('un preset coincide consigo mismo y no con los demás', () => {
  for (const p of PRESETS_BASE) {
    const coinciden = PRESETS_BASE.filter((q) => mismosAjustes(p.ajustes, q.ajustes));
    assert.deepEqual(coinciden.map((x) => x.id), [p.id]);
  }
});
test('ignora lo oculto: calidad con objetivo de peso', () =>
  assert.ok(mismosAjustes({ ...normalizar({}), objetivo: true, calidad: 50 }, { ...normalizar({}), objetivo: true, calidad: 90 })));
test('ignora medidas de modos inactivos', () =>
  assert.ok(mismosAjustes({ modo: 'none', lado: 100 }, { modo: 'none', lado: 999 })));
test('distingue formatos', () =>
  assert.ok(!mismosAjustes({ formato: 'image/png' }, { formato: 'image/webp' })));
test('limpiarAjustes descarta tipos incorrectos y claves desconocidas', () => {
  const l = limpiarAjustes({ formato: 5, calidad: 'x', modo: 'raro', lado: 1000, evil: 1, fondo: 'rojo', plantilla: 'a' });
  assert.equal(l.formato, undefined);
  assert.equal(l.calidad, undefined);
  assert.equal(l.modo, 'none');
  assert.equal(l.lado, 1000);
  assert.equal(l.evil, undefined);
  assert.equal(l.fondo, undefined);
  assert.equal(l.plantilla, 'a');
});
test('limpiarPresetsPropios tolera basura', () => {
  assert.deepEqual(limpiarPresetsPropios('nada'), []);
  assert.deepEqual(limpiarPresetsPropios([null, { nombre: '', ajustes: {} }, { nombre: 'ok' }]), []);
  const r = limpiarPresetsPropios([{ nombre: ' Mío ', ajustes: { formato: 'image/png' } }]);
  assert.equal(r[0].nombre, 'Mío');
  assert.equal(r[0].id, 'propio:Mío');
});
