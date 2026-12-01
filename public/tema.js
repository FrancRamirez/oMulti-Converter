// Aplica el tema guardado antes de que se pinte la página (evita el parpadeo).
(function () {
  try {
    var t = JSON.parse(localStorage.getItem('omulti:tema'));
    if (t === 'claro' || t === 'oscuro') document.documentElement.dataset.tema = t;
  } catch (e) { /* sin almacenamiento: se usa el tema del sistema */ }
})();
