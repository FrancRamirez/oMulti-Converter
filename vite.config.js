import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';

// Lee los encabezados de public/_headers (el archivo que usa Cloudflare Pages) para aplicarlos
// también en `npm run preview`: así se prueba la CSP real en local antes de publicar.
function encabezadosDeCloudflare() {
  const encabezados = {};
  let enBloqueGlobal = false;
  for (const linea of readFileSync('public/_headers', 'utf8').split('\n')) {
    if (!linea.trim() || linea.trim().startsWith('#')) continue;
    if (!/^\s/.test(linea)) {
      enBloqueGlobal = linea.trim() === '/*';
      continue;
    }
    if (!enBloqueGlobal) continue;
    const i = linea.indexOf(':');
    encabezados[linea.slice(0, i).trim()] = linea.slice(i + 1).trim();
  }
  return encabezados;
}

export default defineConfig({
  worker: { format: 'es' },
  build: {
    target: 'es2022',
    // Sin el polyfill de modulepreload no queda ninguna llamada a fetch en el código compilado.
    modulePreload: { polyfill: false }
  },
  preview: { headers: encabezadosDeCloudflare() }
});
