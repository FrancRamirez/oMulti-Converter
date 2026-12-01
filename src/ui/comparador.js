// Comparador antes/después con divisor deslizante.
// El divisor es un <input type="range"> transparente: funciona con ratón, tacto y teclado.

export function crearComparador(contenedor, etiquetaAccesible) {
  contenedor.classList.add('comparador');

  const antes = document.createElement('img');
  antes.className = 'comp-antes';
  antes.alt = 'Imagen original';

  const despues = document.createElement('img');
  despues.className = 'comp-despues';
  despues.alt = 'Imagen convertida';
  despues.hidden = true;

  const linea = document.createElement('div');
  linea.className = 'comp-linea';
  linea.hidden = true;

  const chipAntes = document.createElement('span');
  chipAntes.className = 'comp-chip comp-chip-antes';
  chipAntes.textContent = 'Original';
  chipAntes.hidden = true;
  const chipDespues = document.createElement('span');
  chipDespues.className = 'comp-chip comp-chip-despues';
  chipDespues.textContent = 'Convertida';
  chipDespues.hidden = true;

  const rango = document.createElement('input');
  rango.type = 'range';
  rango.min = '0';
  rango.max = '100';
  rango.value = '50';
  rango.className = 'comp-rango';
  rango.setAttribute('aria-label', etiquetaAccesible);
  rango.hidden = true;

  const fijarPos = () => {
    contenedor.style.setProperty('--pos', `${rango.value}%`);
    const v = Number(rango.value);
    rango.setAttribute('aria-valuetext', `Original ${v}%, convertida ${100 - v}%`);
  };
  rango.addEventListener('input', fijarPos);
  fijarPos();

  contenedor.append(antes, despues, linea, chipAntes, chipDespues, rango);

  return {
    imgAntes: antes,
    fijarAntes(url) {
      if (url) antes.src = url;
      else antes.removeAttribute('src');
    },
    // Sin URL se muestra solo el original.
    fijarDespues(url) {
      const hay = Boolean(url);
      if (hay && despues.getAttribute('src') !== url) despues.src = url;
      if (!hay) despues.removeAttribute('src');
      for (const nodo of [despues, linea, chipAntes, chipDespues, rango]) nodo.hidden = !hay;
    }
  };
}
