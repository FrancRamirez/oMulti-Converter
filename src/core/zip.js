// ZIP en streaming con client-zip (sin compresión: las imágenes ya están comprimidas).
// En Chromium se escribe directo a disco con File System Access API, sin armar el ZIP en memoria.
// En otros navegadores se arma como Blob y se descarga.
import { downloadZip } from 'client-zip';

function nombresUnicos(entradas) {
  const usados = new Set();
  const ahora = new Date();
  return entradas.map(({ nombre, blob }) => {
    const punto = nombre.lastIndexOf('.');
    const base = punto > 0 ? nombre.slice(0, punto) : nombre;
    const ext = punto > 0 ? nombre.slice(punto) : '';
    let candidato = nombre;
    let n = 1;
    while (usados.has(candidato.toLowerCase())) {
      n++;
      candidato = `${base} (${n})${ext}`;
    }
    usados.add(candidato.toLowerCase());
    return { name: candidato, input: blob, lastModified: ahora };
  });
}

export async function guardarZip(entradas, nombreArchivo) {
  // El selector de archivos exige un gesto del usuario: se abre antes de cualquier trabajo largo.
  let escritura = null;
  if ('showSaveFilePicker' in window) {
    const handle = await window.showSaveFilePicker({
      suggestedName: nombreArchivo,
      types: [{ description: 'Archivo ZIP', accept: { 'application/zip': ['.zip'] } }]
    });
    escritura = await handle.createWritable();
  }

  const respuesta = downloadZip(nombresUnicos(entradas));

  if (escritura) {
    await respuesta.body.pipeTo(escritura); // cierra el archivo al terminar
    return;
  }

  const blob = await respuesta.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombreArchivo;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
