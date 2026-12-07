import { FB } from "./firebase.js";
import { manejar } from "./acciones.js";
import { estado } from "./estado.js";
import { cargarAuditoria } from "./paginas/auditoria.js";
import { cargarIncidencias } from "./paginas/incidencias.js";
import { cargarMonitoreo } from "./paginas/monitoreo.js";
import { cargarCatalogo } from "./paginas/rutas.js";
import { leerBorradorSalida } from "./paginas/salidas.js";
import { cargarSoporte } from "./paginas/soporte.js";
import { cargarTarifas } from "./paginas/tarifas.js";
import { cargarUnidades } from "./paginas/unidades.js";
import { cargarUsuarios } from "./paginas/usuarios.js";
import { cargarCredencial, cargarExpediente, cargarVerificaciones } from "./paginas/verificaciones.js";
import { primerResultado } from "./busqueda.js";
import { cambiarTamano, reiniciarPaginas } from "./paginador.js";
import { pintar, repintarSinPerder } from "./render.js";
import { parseRuta } from "./util.js";

document.getElementById("app").addEventListener("click", (evento) => {
  if (estado.busqueda.abierta && !evento.target.closest(".busqueda-global")) {
    estado.busqueda.abierta = false;
    pintar();
  }
  if (evento.target.classList?.contains("modal-fondo")) {
    manejar(evento.target.dataset.cerrar, {});
    return;
  }
  if (estado.campana && !evento.target.closest(".avisos-global")) {
    estado.campana = false;
    pintar();
  }
  if (estado.menuNuevo && !evento.target.closest(".nuevo-global")) {
    estado.menuNuevo = false;
    pintar();
  }
  const nodo = evento.target.closest("[data-accion]");
  if (!nodo || nodo.dataset.accion === "descartar-ruta") {
    if (nodo?.dataset.accion === "descartar-ruta") estado.borradorRuta = null;
    return;
  }
  if (nodo.dataset.accion !== "ir") evento.preventDefault();
  manejar(nodo.dataset.accion, nodo.dataset);
});

document.getElementById("app").addEventListener("input", (evento) => {
  if (evento.target.tagName === "SELECT") return;
  const filtro = evento.target.dataset.filtro;
  if (!filtro) {
    if (evento.target.id?.startsWith("sal-") || evento.target.id === "sal-capacidad") {
      leerBorradorSalida();
      estado.foco = evento.target.id;
      pintar();
    }
    return;
  }
  estado.foco = evento.target.id;
  const valor = evento.target.value;
  reiniciarPaginas();
  if (filtro === "rechazo-otro") {
    estado.rechazo.otro = valor;
    return;
  }
  if (filtro === "busca-global") {
    estado.busqueda = { texto: valor, abierta: true };
    pintar();
    return;
  }
  if (filtro === "verificaciones") estado.filtros.verificaciones.texto = valor;
  if (filtro === "rutas") estado.filtros.rutas.texto = valor;
  if (filtro === "salidas") estado.filtros.salidas.texto = valor;
  if (filtro === "incidencias") estado.filtros.incidencias.texto = valor;
  if (filtro === "usuarios") estado.filtros.usuarios.texto = valor;
  if (filtro === "unidades") estado.filtros.unidades.texto = valor;
  if (filtro === "aud-texto") estado.auditoria.texto = valor;
  pintar();
});

document.getElementById("app").addEventListener("change", (evento) => {
  const filtro = evento.target.dataset.filtro;
  if (!filtro && evento.target.id?.startsWith("sal-")) {
    leerBorradorSalida();
    pintar();
    return;
  }
  if (!filtro) return;
  const valor = evento.target.value;
  if (filtro === "rechazo-motivo") {
    estado.rechazo.motivo = valor;
    pintar();
    return;
  }
  if (filtro === "pag-tam") {
    cambiarTamano(evento.target.dataset.clave, valor);
    pintar();
    return;
  }
  reiniciarPaginas();
  if (filtro === "ver-rol") estado.filtros.verificaciones.rol = valor;
  if (filtro === "sal-fecha") estado.filtros.salidas.fecha = valor;
  if (filtro === "sal-ruta") estado.filtros.salidas.ruta = valor;
  if (filtro === "inc-estado") estado.filtros.incidencias.estado = valor;
  if (filtro === "inc-tipo") estado.filtros.incidencias.tipo = valor;
  if (filtro === "usr-rol") estado.filtros.usuarios.rol = valor;
  if (filtro === "uni-docs") estado.filtros.unidades.docs = valor;
  if (filtro === "usr-ver") estado.filtros.usuarios.verificacion = valor;
  if (filtro === "sop-filtro") estado.soporte.filtro = valor;
  if (filtro === "aud-accion") estado.auditoria.accion = valor;
  if (filtro === "aud-dias") {
    estado.auditoria.dias = Number(valor);
    cargarAuditoria().then(pintar);
  }
  if (filtro === "mon-ruta") estado.monitoreo.ruta = valor;
  if (filtro === "mon-operador") estado.monitoreo.operador = valor;
  if (filtro === "mon-dias") {
    estado.monitoreo.dias = Number(valor);
    cargarMonitoreo().then(pintar);
  }
  if (filtro === "tar-dias") {
    estado.tarifas.dias = Number(valor);
    cargarTarifas().then(pintar);
  }
  pintar();
});

document.getElementById("app").addEventListener("submit", (evento) => {
  evento.preventDefault();
  if (evento.target.id === "form-login") manejar("entrar", {});
  if (evento.target.id === "form-tarifas") manejar("guardar-tarifas", {});
  if (evento.target.id === "form-respuesta") manejar("caso-responder", {});
  if (evento.target.id === "form-soporte") manejar("crear-soporte", {});
  if (evento.target.id === "form-usuario") manejar("usr-guardar", {});
  if (evento.target.id === "form-unidad") manejar("uni-guardar", {});
  if (evento.target.id === "form-doc-unidad") manejar("uni-doc", {});
  if (evento.target.id === "form-mant") manejar("uni-mant", {});
});

document.addEventListener("keydown", (evento) => {
  if ((evento.metaKey || evento.ctrlKey) && evento.key.toLowerCase() === "k") {
    evento.preventDefault();
    document.getElementById("busca-global")?.focus();
    return;
  }
  if (evento.key === "Escape") {
    const abierto = document.querySelector(".modal-fondo");
    if (abierto) {
      manejar(abierto.dataset.cerrar, {});
      return;
    }
  }
  if (evento.target.id !== "busca-global") return;
  if (evento.key === "Escape") {
    estado.busqueda = { texto: "", abierta: false };
    estado.foco = "";
    pintar();
  }
  if (evento.key === "Enter") {
    const destino = primerResultado(evento.target.value);
    if (destino) location.hash = destino;
  }
});

document.getElementById("app").addEventListener("focusin", (evento) => {
  if (evento.target.id === "busca-global" && estado.busqueda.texto && !estado.busqueda.abierta) {
    estado.busqueda.abierta = true;
    estado.foco = "busca-global";
    pintar();
  }
});

/**
 * Secciones que piden sus datos al abrirse (monitoreo, soporte, auditoría, tarifas).
 * Se llama al cambiar de ruta y también al iniciar sesión, para que recargar la
 * página estando ya en una de ellas no la deje vacía.
 */
function cargarSeccionBajoDemanda() {
  if (!estado.sesion) return;
  const { path } = parseRuta();
  if (path === "/monitoreo") cargarMonitoreo().then(pintar);
  if (path === "/soporte") cargarSoporte();
  if (path === "/auditoria") {
    estado.auditoria.cargando = true;
    pintar();
    cargarAuditoria().then(pintar);
  }
  if (path === "/tarifas") {
    estado.tarifas.cargando = true;
    pintar();
    cargarTarifas().then(pintar);
  }
}

document.addEventListener("fullscreenchange", () => pintar());

window.addEventListener("hashchange", () => {
  estado.busqueda = { texto: "", abierta: false };
  estado.menuNuevo = false;
  estado.confirmar = null;
  estado.suspender = null;
  if (!parseRuta().path.startsWith("/usuarios/")) estado.usuarioForm = null;
  estado.rechazo.abierto = false;
  estado.unidad.modal = null;
  estado.monitoreo.modalPasajeros = false;
  estado.auditoria.abierto = "";
  estado.menu = false;
  estado.campana = false;
  estado.foco = "";
  pintar();
  const { path } = parseRuta();
  if (estado.sesion && path.startsWith("/verificaciones")) cargarVerificaciones().then(repintarSinPerder);
  if (estado.sesion && ["/", "/rutas", "/salidas"].includes(path)) {
    estado.catalogoCargando = true;
    pintar();
    cargarCatalogo().then(repintarSinPerder);
  }
  if (estado.sesion && path.startsWith("/incidencias")) {
    estado.incidenciasCargando = true;
    pintar();
    cargarIncidencias().then(repintarSinPerder);
  }
  if (estado.sesion && path.startsWith("/usuarios")) {
    estado.usuariosCargando = true;
    pintar();
    cargarUsuarios().then(repintarSinPerder);
  }
  if (estado.sesion && (path.startsWith("/unidades") || path.startsWith("/salidas"))) cargarUnidades().then(repintarSinPerder);
  cargarSeccionBajoDemanda();
  cargarCredencial();
  cargarExpediente();
});

if (!location.hash) location.hash = "#/";
pintar();

FB.disponible().then((hay) => {
  if (!hay) {
    estado.sinConfig = true;
    estado.cargandoSesion = false;
    pintar();
    return;
  }
  FB.alCambiarSesion(async (perfil, mensaje) => {
    const habiaSesion = estado.sesion;
    estado.cargandoSesion = false;
    estado.sesion = Boolean(perfil);
    // Al cerrar sesión se vuelve al inicio y se descarta lo que había en memoria
    // (filtros, páginas, datos): quien entre después empieza en el dashboard.
    if (!perfil && habiaSesion) {
      location.hash = "#/";
      location.reload();
      return;
    }
    estado.errorLogin = mensaje;
    if (perfil) {
      estado.perfil = { ...estado.perfil, ...perfil };
      if (perfil.esSoporte) {
        location.hash = "#/soporte";
        await cargarSoporte();
      } else {
        await Promise.all([
          cargarVerificaciones(),
          cargarCatalogo(),
          cargarIncidencias(),
          cargarUsuarios(),
          cargarUnidades(),
        ]);
      }
    } else {
      estado.verificaciones = [];
      estado.rutas = [];
      estado.salidas = [];
      estado.operadores = [];
      estado.incidencias = [];
      estado.usuarios = [];
      estado.credencial = { uid: "", estado: "", urls: [] };
    }
    pintar();
    cargarSeccionBajoDemanda();
    cargarCredencial();
    cargarExpediente();
  });
});
