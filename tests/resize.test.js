import test from 'node:test';
import assert from 'node:assert/strict';
import { calcularDimensiones as c } from '../src/core/resize.js';

test('sin cambios', () => assert.deepEqual(c(4000, 3000, { modo: 'none' }), { ancho: 4000, alto: 3000 }));
test('px con proporción: caja', () =>
  assert.deepEqual(c(4000, 3000, { modo: 'px', ancho: 800, alto: 600, mantener: true, noAgrandar: true }), { ancho: 800, alto: 600 }));
test('px con proporción: foto vertical no se deforma', () =>
  assert.deepEqual(c(3000, 4000, { modo: 'px', ancho: 800, alto: 600, mantener: true, noAgrandar: true }), { ancho: 450, alto: 600 }));
test('no agrandar', () =>
  assert.deepEqual(c(1000, 500, { modo: 'px', ancho: 2000, alto: 1000, mantener: true, noAgrandar: true }), { ancho: 1000, alto: 500 }));
test('agrandar permitido', () =>
  assert.deepEqual(c(1000, 500, { modo: 'px', ancho: 2000, alto: 1000, mantener: true, noAgrandar: false }), { ancho: 2000, alto: 1000 }));
test('px sin proporción', () =>
  assert.deepEqual(c(1000, 500, { modo: 'px', ancho: 2000, alto: 250, mantener: false, noAgrandar: true }), { ancho: 1000, alto: 250 }));
test('porcentaje', () => assert.deepEqual(c(4000, 3000, { modo: 'porcentaje', porcentaje: 50, noAgrandar: true }), { ancho: 2000, alto: 1500 }));
test('porcentaje no agranda', () =>
  assert.deepEqual(c(1000, 500, { modo: 'porcentaje', porcentaje: 200, noAgrandar: true }), { ancho: 1000, alto: 500 }));
test('lado mayor', () => assert.deepEqual(c(4000, 3000, { modo: 'lado', lado: 1920, noAgrandar: true }), { ancho: 1920, alto: 1440 }));
test('mínimo 1 px', () => assert.deepEqual(c(100, 10, { modo: 'porcentaje', porcentaje: 1, noAgrandar: true }), { ancho: 1, alto: 1 }));
