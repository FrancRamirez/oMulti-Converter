# oMulti Converter

Conversor y compresor de imágenes que **procesa todo en el navegador**. Los archivos nunca salen de tu dispositivo: no hay servidor, no hay subidas, no hay analíticas.

> Estado: versión 1 en preparación (imágenes). El video llega en etapas posteriores. Ver `oMulti_Converter_Hoja_de_Ruta.txt`.

## Por qué existe

Muchas herramientas en línea piden subir tus fotos a un servidor ajeno para comprimirlas o convertirlas. Eso es lento, depende de tu conexión y obliga a confiar tus archivos a un tercero. oMulti Converter hace el mismo trabajo de forma local, con las APIs que ya trae el navegador, y la promesa de privacidad está respaldada por la propia configuración de la página (ver [Privacidad](#privacidad)).

## Qué hace

- **Conversión** entre JPEG, PNG y WebP, mostrando solo los formatos que tu navegador puede codificar.
- **Control de tamaño**: redimensionar por píxeles, porcentaje o lado mayor, con la opción «no agrandar». Corrección de orientación EXIF.
- **Objetivo de peso** («menos de X MB»): busca la mayor calidad que cabe, con búsqueda binaria.
- **Lotes**: varias imágenes con cola, progreso por archivo, cancelar, reintentar, convertir una sola o solo las seleccionadas, y descarga en ZIP.
- **Comparador antes/después** con divisor deslizante.
- **Presets** (Equilibrado, WhatsApp, Web, Email, Discord) y presets propios guardados en el navegador. Plantilla de nombres de archivo. Modo simple y modo avanzado.
- **Metadatos**: muestra el EXIF de la original (incluida la ubicación GPS) y la imagen convertida no lo conserva.
- Tema automático, claro u oscuro. Funciona con teclado y en pantallas pequeñas.

## Capturas

| Inicio | Comparador |
|---|---|
| ![Pantalla de inicio](docs/capturas/inicio-claro.png) | ![Comparador antes/después](docs/capturas/comparador.png) |

| Galería de un lote | Metadatos y ajustes |
|---|---|
| ![Galería de imágenes](docs/capturas/galeria.png) | ![Panel de metadatos y modo avanzado](docs/capturas/metadatos-avanzado.png) |

| Modo simple | Modo avanzado | Móvil, tema oscuro |
|---|---|---|
| ![Presets del modo simple](docs/capturas/modo-simple.png) | ![Ajustes del modo avanzado](docs/capturas/modo-avanzado.png) | ![Vista móvil con tema oscuro](docs/capturas/movil-oscuro.png) |

## Privacidad

La promesa «tus archivos nunca salen del dispositivo» no depende de que confíes en mí: se puede comprobar.

- **CSP estricta** (`public/_headers`): `connect-src 'self'` impide que la página abra conexiones a otros sitios, aunque hubiera un error en el código. No se permiten scripts ni estilos en línea, ni de terceros.
- **Sin analíticas ni recursos externos**: ni fuentes, ni CDN, ni *trackers*. En el código compilado no queda ninguna llamada a `fetch`, `XMLHttpRequest` ni `sendBeacon`.
- **Comprobación manual**: abre la pestaña *Red* de las herramientas de desarrollo, convierte una imagen y verifica que no sale ninguna petición. La lista completa está en [`docs/pruebas-manuales.md`](docs/pruebas-manuales.md).
- **Metadatos fuera**: al volver a dibujar la imagen en un canvas, la salida no incluye EXIF ni GPS.

## Cómo funciona

```
Archivos ─► cola (2-3 a la vez) ─► Web Worker ─► decodificar ─► redimensionar ─► codificar ─► Blob
                │                                   (createImageBitmap)   (OffscreenCanvas)
                └─ progreso, cancelar, reintentar            └─ un worker por trabajo en curso
```

### Decisiones técnicas

- **Web Workers + OffscreenCanvas**: la decodificación, el redimensionado y la codificación ocurren fuera del hilo principal, así que la interfaz no se congela con fotos grandes.
- **Cola con concurrencia limitada (2 o 3)**: más trabajos simultáneos no aceleran y sí multiplican el uso de memoria. El número depende de los núcleos del equipo.
- **Cancelar = terminar el worker**: no se puede interrumpir una codificación a la mitad, pero terminar el worker libera toda su memoria al instante. El siguiente trabajo arranca con uno nuevo.
- **Manejo de memoria**: la imagen decodificada se cierra antes de codificar, los canvas intermedios se liberan, los workers inactivos se cierran al vaciar la cola, y las URLs de descarga y miniaturas se revocan al quitar o reconvertir. Las miniaturas se generan de una en una.
- **Reducción por pasos**: al achicar mucho, la imagen se reduce por mitades sucesivas en vez de golpe, lo que evita bordes dentados.
- **ZIP en streaming** con [`client-zip`](https://github.com/Touffy/client-zip) y sin compresión (las imágenes ya están comprimidas). En Chromium se escribe directo a disco con la File System Access API, sin armar el ZIP en memoria. En los demás navegadores se arma como Blob.
- **Errores por archivo**: un archivo dañado, o un worker que se cae por falta de memoria, solo afecta a su tarjeta; el lote sigue. Los mensajes dicen qué pasó y qué hacer.
- **Sin framework**: JavaScript puro con Vite. Toda la aplicación compilada pesa menos de 25 KB comprimidos.
- **Pruebas**: la lógica que no depende del DOM (cola, cálculo de tamaños, lector de EXIF, plantilla de nombres, presets, mensajes de error) tiene tests con `node:test`.

### Límites conocidos

- **Calidad del JPEG**: el codificador del navegador es básico. Con el mismo peso, un JPEG de MozJPEG se ve mejor. Está previsto para la Etapa 7.
- **PNG** no tiene control de calidad, así que el objetivo de peso no aplica; hay que reducir el tamaño o cambiar de formato.
- **Fotos muy grandes** (decenas de megapíxeles) pueden agotar la memoria, sobre todo en móviles. Cuando falla, la tarjeta muestra un mensaje claro y el resto del lote sigue.
- **Safari y Firefox** no tienen el selector de guardado directo: el ZIP se arma en memoria antes de descargarse. Safari puede no codificar WebP; en ese caso la opción no aparece.
- **HEIC y AVIF** no están soportados todavía.
- Los metadatos solo se **leen** en JPEG. La salida nunca los conserva.

## Desarrollo

```bash
npm install
npm run dev      # servidor local
npm run build    # genera dist/
npm run preview  # sirve dist/ con las mismas cabeceras (incluida la CSP) que Cloudflare Pages
npm test         # tests (node:test)
```

## Publicación en Cloudflare Pages

1. Conectar el repositorio.
2. Comando de compilación: `npm run build`. Carpeta de salida: `dist`.
3. `public/_headers` se copia a `dist/` y Cloudflare Pages lo aplica solo (CSP, Permissions-Policy y otras cabeceras de seguridad).
4. Comprobar las cabeceras de la página publicada con las herramientas de desarrollo (pestaña *Red*).

## Estructura

```
index.html
public/_headers      CSP y cabeceras de seguridad para Cloudflare Pages
public/tema.js       aplica el tema guardado antes de pintar (sin parpadeo)
src/main.js          arranque e interfaz
src/ui/              dropzone, galería, comparador
src/workers/         procesamiento en segundo plano
src/core/            cola, tamaños, EXIF, presets, nombres, errores, ZIP, capacidades
src/codecs/          módulos WASM (carga bajo demanda, etapas futuras)
tests/               tests con node:test
docs/                lista de pruebas manuales y capturas
```

## Licencia

MIT
