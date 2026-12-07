import { estado } from "./estado.js";

export const TAMANOS = [10, 25, 50, 100];

function config(clave) {
  if (!estado.paginas[clave]) estado.paginas[clave] = { pag: 0, tam: TAMANOS[0] };
  return estado.paginas[clave];
}

/**
 * Parte `lista` en páginas para la tabla `clave`.
 * Devuelve las filas de la página actual y el pie con el selector de
 * registros por página y los botones anterior/siguiente.
 */
export function paginar(clave, lista) {
  const c = config(clave);
  const total = lista.length;
  const paginas = Math.max(1, Math.ceil(total / c.tam));
  c.pag = Math.min(Math.max(c.pag, 0), paginas - 1);
  const desde = c.pag * c.tam;
  const filas = lista.slice(desde, desde + c.tam);
  const rango = total === 0 ? "0 registros" : `${desde + 1}–${desde + filas.length} de ${total}`;
  const opciones = TAMANOS.map((n) => `<option value="${n}" ${n === c.tam ? "selected" : ""}>${n}</option>`).join("");
  const pie = `<div class="pie-tabla">
    <span>${rango}</span>
    <div class="paginador">
      <label>Filas <select class="campo" data-filtro="pag-tam" data-clave="${clave}" aria-label="Registros por página">${opciones}</select></label>
      <button type="button" class="pag-boton" data-accion="pag" data-clave="${clave}" data-delta="-1" aria-label="Página anterior" ${c.pag === 0 ? "disabled" : ""}>‹</button>
      <span>Página ${c.pag + 1} de ${paginas}</span>
      <button type="button" class="pag-boton" data-accion="pag" data-clave="${clave}" data-delta="1" aria-label="Página siguiente" ${c.pag >= paginas - 1 ? "disabled" : ""}>›</button>
    </div>
  </div>`;
  return { filas, pie };
}

export function cambiarPagina(clave, delta) {
  config(clave).pag += Number(delta);
}

export function cambiarTamano(clave, tam) {
  const c = config(clave);
  c.tam = Number(tam);
  c.pag = 0;
}

/** Al filtrar o buscar, todas las tablas vuelven a la primera página. */
export function reiniciarPaginas() {
  for (const c of Object.values(estado.paginas)) c.pag = 0;
}
