import test from 'node:test';
import assert from 'node:assert/strict';
import { ErrorLectura, ErrorSalida, describirError, pistaFormato } from '../src/core/errores.js';

test('error de lectura', () => assert.match(describirError(new ErrorLectura()), /No se pudo leer la imagen/));
test('error de salida', () => assert.match(describirError(new ErrorSalida()), /falta de memoria/));
test('RangeError se explica como memoria', () => assert.match(describirError(new RangeError('x')), /memoria/));
test('mensajes de memoria del navegador', () => assert.match(describirError(new Error('Out of memory')), /memoria/));
test('error desconocido: mensaje genérico con acción', () => assert.match(describirError(new Error('???')), /Prueba con otro formato/));
test('sin objeto de error', () => assert.ok(describirError(undefined).length > 10));
test('pista para HEIC por extensión y por tipo', () => {
  assert.match(pistaFormato('IMG_0001.HEIC'), /JPEG/);
  assert.match(pistaFormato('foto', 'image/heif'), /JPEG/);
  assert.equal(pistaFormato('foto.jpg', 'image/jpeg'), '');
});
