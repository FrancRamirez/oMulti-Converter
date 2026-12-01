# Pruebas manuales — Etapa 5

Lo que no se puede automatizar: hay que hacerlo en navegadores y dispositivos reales.
Antes de empezar: `npm run build && npm run preview` (sirve con la CSP real) o usa la página ya publicada.

## 1. Privacidad y CSP

- [X] Abre las herramientas de desarrollo → pestaña **Red**. Recarga y convierte una imagen: no debe salir ninguna petición a otros dominios.
- [X] Pestaña **Consola**: no debe haber errores de «Content Security Policy» al usar todas las funciones (cargar, convertir, miniaturas, comparar, ZIP, tema, presets).
- [X] En la pestaña **Red**, abre la petición del documento y comprueba que están `Content-Security-Policy`, `Permissions-Policy`, `Referrer-Policy` y `X-Content-Type-Options`. (COOP/COEP se añaden en la Etapa 8, con ffmpeg.wasm.)
- [X] **Modo avión**: carga la página, desconecta la red y convierte una imagen y un lote. Debe funcionar igual. (Sin la PWA de la Etapa 6, la página no abre sin conexión desde cero.)

## 2. Responsive

Con las herramientas de desarrollo en modo dispositivo (o un móvil real). Anchos: 360, 390, 768, 1024, 1440.

- [X] No hay scroll horizontal en ningún ancho.
- [X] En pantallas estrechas los ajustes aparecen antes que las imágenes.
- [X] Los botones se pueden pulsar con el dedo sin tocar otro por error.
- [X] El diálogo de comparación cabe y el divisor se arrastra con el dedo.
- [X] La galería con 8 o más imágenes y el botón «Mostrar todas / Mostrar menos» se ven bien.

## 3. Tema

- [X] El botón de la cabecera alterna automático → claro → oscuro.
- [X] Recarga la página: se mantiene el tema elegido y no hay parpadeo.
- [X] En automático, cambia el tema de tu sistema y comprueba que la página lo sigue.

## 4. Teclado y lector de pantalla

- [X] Recorre toda la página solo con Tab / Shift+Tab: el foco siempre se ve y el orden es lógico.
- [X] La zona de carga se activa con Enter y con Espacio.
- [X] Los presets, las casillas y los botones de cada tarjeta se usan con el teclado.
- [X] El comparador se mueve con las flechas izquierda y derecha.
- [X] El diálogo de comparación se cierra con Escape y el foco vuelve al botón «Comparar».
- [X] Al quitar una imagen, el foco no se pierde (pasa al resumen).
- [X] Con un lector de pantalla (NVDA en Windows, VoiceOver en Mac/iOS, TalkBack en Android): se anuncian los avisos y el resumen, y cada botón de una tarjeta dice a qué archivo pertenece.

## 5. Navegadores

Para cada navegador, repite el mismo guion: una foto sola, un lote de 5, preset, comparador, ZIP.

| Navegador | Foto sola | Lote + ZIP | Comparador | Notas |
|---|---|---|---|---|
| Chrome (escritorio) | | | | El ZIP debe usar el selector de guardado |
| Edge | | | | |
| Firefox | | | | El ZIP se descarga directo |
| Safari (Mac) | | | | ¿Aparece WebP? ¿HEIC se abre? |
| Chrome Android | | | | |
| Safari iOS | | | | Probar una foto grande del iPhone |

## 6. Memoria y estrés (pendiente de la Etapa 3)

- [X] 50 fotos grandes (5 MB o más cada una) sin cerrar la pestaña: conversión completa y ZIP.
- [X] Mientras convierte, el uso de memoria de la pestaña no crece sin parar (Administrador de tareas de Chrome: Shift+Esc).
- [X] Una foto de más de 50 megapíxeles: debe convertirse o dar un mensaje claro, sin colgar la pestaña.
- [X] Un archivo corrupto en medio del lote: solo esa tarjeta falla.

## 7. Lighthouse

En Chrome, sobre la página publicada o `npm run preview`: herramientas de desarrollo → **Lighthouse** → modo *Navegación*, dispositivo *Móvil* y luego *Escritorio*, todas las categorías.

- [!] Rendimiento — error `NO_NAVSTART`: es un fallo de la medición, no un problema de rendimiento. Repetir con esta versión.
- [100] Accesibilidad
- [100] Buenas prácticas
- [91] SEO — repetir con esta versión (se añadió `robots.txt`).

Anota los puntajes y pásamelos junto con las advertencias para corregirlas.

**Si Lighthouse vuelve a dar `NO_NAVSTART`** (en este orden):
1. Prueba en una ventana de incógnito con las extensiones desactivadas (es la causa más común).
2. Cierra las demás pestañas y repite sin tocar la página mientras mide.
3. Mídelo desde la consola, que usa un Chrome limpio: `npm run build`, `npm run preview` y, en otra terminal, `npx lighthouse http://localhost:4173 --form-factor=mobile --view`.
4. Si sigue fallando, pásame el mensaje completo.

## 8. Capturas para el README

Están en `docs/capturas/` y se enlazan desde el README.

- [X] Vista inicial (tema claro) — `inicio-claro.png`
- [X] Una foto con el comparador antes/después — `comparador.png`
- [~] Galería con varias imágenes y el resumen del lote — `galeria.png`. Repetir con **todo el lote convertido**: así se ve el ahorro total en la línea de resumen y el botón «Descargar ZIP».
- [~] Modo avanzado con el panel de metadatos abierto — `metadatos-avanzado.png`. Repetir con una foto JPEG hecha con el celular: el panel de la captura actual dice «no se encontraron metadatos» y no muestra lo que hace la función. **Cuidado**: una foto con GPS real muestra tu ubicación; usa una foto tomada en un lugar que no sea privado o tapa las coordenadas antes de publicarla.
- [X] Vista en móvil — `movil-oscuro.png`
- [X] Tema oscuro — `movil-oscuro.png`, `metadatos-avanzado.png`
- [X] Extras: modo simple (`modo-simple.png`) y modo avanzado (`modo-avanzado.png`)

Al repetir una captura, guárdala con el mismo nombre para no tocar el README.
