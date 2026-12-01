// Carga de archivos: selector, arrastrar y soltar, y pegar desde el portapapeles.

export function iniciarDropzone({ zona, input, alRecibir }) {
  const entregar = (lista) => {
    const imagenes = [...lista].filter((f) => f.type.startsWith('image/'));
    alRecibir(imagenes, lista.length);
  };

  zona.addEventListener('click', () => input.click());
  zona.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      input.click();
    }
  });

  input.addEventListener('change', () => {
    entregar(input.files);
    input.value = '';
  });

  ['dragenter', 'dragover'].forEach((ev) =>
    zona.addEventListener(ev, (e) => {
      e.preventDefault();
      zona.classList.add('activa');
    })
  );
  ['dragleave', 'drop'].forEach((ev) =>
    zona.addEventListener(ev, (e) => {
      e.preventDefault();
      zona.classList.remove('activa');
    })
  );
  zona.addEventListener('drop', (e) => entregar(e.dataTransfer.files));

  document.addEventListener('paste', (e) => {
    const archivos = [...(e.clipboardData?.files ?? [])];
    if (archivos.length) entregar(archivos);
  });
}
