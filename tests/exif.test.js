import test from 'node:test';
import assert from 'node:assert/strict';
import { parsearExif } from '../src/core/exif.js';

// Construye un JPEG mínimo con un APP1/EXIF. entradas: { tag, tipo, valores } (tipo 2 ASCII, 3 SHORT, 4 LONG, 5 RATIONAL).
// Un valor { ifd: n } en un LONG apunta al IFD número n.
function construirJpeg(ifds, little) {
  const t = { 2: 1, 3: 2, 4: 4, 5: 8 };
  const tam = (e) => (e.tipo === 2 ? e.valores.length + 1 : e.valores.length) * t[e.tipo];
  const tamIfd = (ifd) => 2 + ifd.length * 12 + 4;
  const offsets = [];
  let pos = 8;
  for (const ifd of ifds) { offsets.push(pos); pos += tamIfd(ifd); }
  let datos = pos;
  const total = pos + ifds.flat().reduce((a, e) => a + (tam(e) > 4 ? tam(e) : 0), 0);
  const buf = new ArrayBuffer(total);
  const v = new DataView(buf);
  v.setUint16(0, little ? 0x4949 : 0x4d4d, false);
  v.setUint16(2, 42, little);
  v.setUint32(4, 8, little);
  const escribir = (p, tipo, x) => {
    if (tipo === 3) v.setUint16(p, x, little);
    else if (tipo === 4) v.setUint32(p, x, little);
    else if (tipo === 5) { v.setUint32(p, x[0], little); v.setUint32(p + 4, x[1], little); }
    else v.setUint8(p, x);
  };
  ifds.forEach((ifd, k) => {
    let e = offsets[k];
    v.setUint16(e, ifd.length, little);
    e += 2;
    for (const ent of ifd) {
      const n = tam(ent);
      v.setUint16(e, ent.tag, little);
      v.setUint16(e + 2, ent.tipo, little);
      v.setUint32(e + 4, ent.tipo === 2 ? ent.valores.length + 1 : ent.valores.length, little);
      let dest = e + 8;
      if (n > 4) { v.setUint32(e + 8, datos, little); dest = datos; datos += n; }
      const lista = ent.tipo === 2 ? [...ent.valores] : ent.valores;
      lista.forEach((x, i) => {
        if (ent.tipo === 2) escribir(dest + i, 1, x.charCodeAt(0));
        else if (typeof x === 'object' && 'ifd' in x) escribir(dest, 4, offsets[x.ifd]);
        else escribir(dest + i * t[ent.tipo], ent.tipo, x);
      });
      e += 12;
    }
  });
  const tiff = new Uint8Array(buf);
  const app1 = new Uint8Array(2 + 2 + 6 + tiff.length);
  const dv = new DataView(app1.buffer);
  dv.setUint16(0, 0xffe1);
  dv.setUint16(2, 2 + 6 + tiff.length);
  app1.set([0x45, 0x78, 0x69, 0x66, 0, 0], 4);
  app1.set(tiff, 10);
  const jpeg = new Uint8Array(2 + app1.length + 2);
  jpeg.set([0xff, 0xd8], 0);
  jpeg.set(app1, 2);
  jpeg.set([0xff, 0xd9], 2 + app1.length);
  return jpeg.buffer;
}

const ifds = [
  [
    { tag: 0x010f, tipo: 2, valores: 'Canon' },
    { tag: 0x0110, tipo: 2, valores: 'EOS 90D' },
    { tag: 0x0112, tipo: 3, valores: [6] },
    { tag: 0x8769, tipo: 4, valores: [{ ifd: 1 }] },
    { tag: 0x8825, tipo: 4, valores: [{ ifd: 2 }] }
  ],
  [
    { tag: 0x829a, tipo: 5, valores: [[1, 250]] },
    { tag: 0x829d, tipo: 5, valores: [[28, 10]] },
    { tag: 0x8827, tipo: 3, valores: [400] },
    { tag: 0x920a, tipo: 5, valores: [[50, 1]] }
  ],
  [
    { tag: 1, tipo: 2, valores: 'S' },
    { tag: 2, tipo: 5, valores: [[34, 1], [36, 1], [3000, 100]] },
    { tag: 3, tipo: 2, valores: 'W' },
    { tag: 4, tipo: 5, valores: [[58, 1], [22, 1], [1200, 100]] }
  ]
];

for (const little of [true, false]) {
  test(`lee cámara, exposición y GPS (${little ? 'little' : 'big'}-endian)`, () => {
    const r = parsearExif(construirJpeg(ifds, little));
    const campo = (e) => r.campos.find((c) => c.etiqueta === e)?.valor;
    assert.equal(campo('Cámara'), 'Canon EOS 90D');
    assert.equal(campo('Exposición'), '1/250 s');
    assert.equal(campo('Apertura'), 'f/2.8');
    assert.equal(campo('ISO'), '400');
    assert.equal(campo('Distancia focal'), '50 mm');
    assert.equal(campo('Orientación'), 'Girada 90° a la derecha');
    assert.ok(Math.abs(r.gps.lat - -(34 + 36 / 60 + 30 / 3600)) < 1e-9, 'latitud sur negativa');
    assert.ok(Math.abs(r.gps.lon - -(58 + 22 / 60 + 12 / 3600)) < 1e-9, 'longitud oeste negativa');
  });
}

test('sin GPS devuelve gps null', () => {
  const r = parsearExif(construirJpeg(ifds.slice(0, 2).map((i, k) => (k === 0 ? i.filter((e) => e.tag !== 0x8825) : i)), true));
  assert.equal(r.gps, null);
});
test('archivos que no son JPEG o están dañados devuelven null', () => {
  assert.equal(parsearExif(new ArrayBuffer(0)), null);
  assert.equal(parsearExif(new Uint8Array([0x89, 0x50, 0x4e, 0x47]).buffer), null);
  assert.equal(parsearExif(new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff, 0x45]).buffer), null);
  const roto = new Uint8Array(construirJpeg(ifds, true)).slice(0, 60).buffer;
  assert.doesNotThrow(() => parsearExif(roto));
});
