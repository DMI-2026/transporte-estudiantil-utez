import { estado } from "./estado.js";
import { montarMapa } from "./paginas/monitoreo.js";
import { leerBorradorRuta } from "./paginas/rutas.js";
import { leerBorradorSalida } from "./paginas/salidas.js";
import { parseRuta } from "./util.js";
import { vista } from "./vista.js";

export function pintar() {
  const { path } = parseRuta();
  if (path !== "/rutas/nueva" && !(path.startsWith("/rutas/") && path !== "/rutas")) {
    estado.borradorRuta = null;
  }
  if (path !== "/salidas/nueva" && !path.startsWith("/salidas/editar/")) estado.borradorSalida = null;
  document.getElementById("app").innerHTML = vista();
  if (path === "/monitoreo") montarMapa();
  if (estado.foco) {
    const campo = document.getElementById(estado.foco);
    if (campo) {
      campo.focus();
      const fin = campo.value.length;
      if (campo.setSelectionRange) campo.setSelectionRange(fin, fin);
    }
  }
  if (estado.aviso) {
    window.setTimeout(() => {
      estado.aviso = "";
      const flotante = document.querySelector(".aviso-flotante");
      if (flotante) flotante.remove();
    }, 2400);
  }
}

export function repintarSinPerder() {
  leerBorradorRuta();
  leerBorradorSalida();
  pintar();
}
