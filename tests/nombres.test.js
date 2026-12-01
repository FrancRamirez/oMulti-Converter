import test from 'node:test';
import assert from 'node:assert/strict';
import { nombreSalida } from '../src/core/nombres.js';

const datos = { nombre: 'foto', ancho: 1600, alto: 1200, ext: 'webp', indice: 3, fecha: '2026-11-29' };

test('plantilla por defecto', () => assert.equal(nombreSalida('', datos), 'foto.webp'));
test('variables', () => assert.equal(nombreSalida('{nombre}_{ancho}px.{ext}', datos), 'foto_1600px.webp'));
test('índice y fecha', () => assert.equal(nombreSalida('{fecha}_{n}.{ext}', datos), '2026-11-29_3.webp'));
test('agrega la extensión si falta', () => assert.equal(nombreSalida('{nombre}_{alto}', datos), 'foto_1200.webp'));
test('no duplica la extensión', () => assert.equal(nombreSalida('{nombre}.WEBP', datos), 'foto.WEBP'));
test('limpia caracteres ilegales', () => assert.equal(nombreSalida('a/b:c*{nombre}', datos), 'a_b_c_foto.webp'));
test('variable desconocida se deja tal cual', () => assert.equal(nombreSalida('{nombre}_{x}', datos), 'foto_{x}.webp'));
test('plantilla vacía de contenido usa el nombre', () => assert.equal(nombreSalida('...', datos), 'foto.webp'));
test('largo máximo', () => assert.ok(nombreSalida('x'.repeat(400), datos).length <= 150));
