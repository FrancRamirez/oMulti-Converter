// localStorage con red de seguridad: puede estar bloqueado (modo privado, políticas del navegador).
const PREFIJO = 'omulti:';

export const almacen = {
  leer(clave, defecto) {
    try {
      const crudo = localStorage.getItem(PREFIJO + clave);
      return crudo === null ? defecto : JSON.parse(crudo);
    } catch {
      return defecto;
    }
  },
  guardar(clave, valor) {
    try {
      localStorage.setItem(PREFIJO + clave, JSON.stringify(valor));
      return true;
    } catch {
      return false;
    }
  }
};
