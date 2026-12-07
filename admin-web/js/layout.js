import { estado } from "./estado.js";
import { htmlBusqueda } from "./busqueda.js";
import { esc, hoyISO, icono, modal, pendientes } from "./util.js";

/** Botón global "Nuevo": ofrece todo lo que se puede crear desde el panel. */
function menuNuevo() {
  const opciones = estado.menuNuevo
    ? `<div class="menu-nuevo" role="menu">
        <button type="button" role="menuitem" data-accion="nuevo-ir" data-href="#/salidas/nueva">${icono("cal")} Salida</button>
        <button type="button" role="menuitem" data-accion="nuevo-ir" data-href="#/rutas/nueva">${icono("ruta")} Ruta</button>
        <button type="button" role="menuitem" data-accion="nuevo-unidad">${icono("bus")} Unidad</button>
        <button type="button" role="menuitem" data-accion="nuevo-soporte">${icono("user")} Cuenta de personal</button>
      </div>`
    : "";
  return `<div class="nuevo-global"><button class="boton" data-accion="nuevo-menu" aria-haspopup="menu" aria-expanded="${estado.menuNuevo}">+ Nuevo</button>${opciones}</div>`;
}

/** Etiqueta corta bajo el icono cuando la barra está minimizada (no caben los nombres completos). */
const ABREVIATURAS = {
  "/": "Inicio", "/monitoreo": "Monit.", "/salidas": "Salidas", "/rutas": "Rutas", "/incidencias": "Incid.",
  "/soporte": "Soporte", "/verificaciones": "Verif.", "/usuarios": "Usuarios", "/unidades": "Unid.",
  "/tarifas": "Tarifas", "/auditoria": "Audit.",
};

export function shell(titulo, seccion, cuerpo) {
  if (!estado.sesion) {
    const cuerpoSesion = estado.cargandoSesion
      ? `<div class="login-cargando"><span class="login-spinner" aria-hidden="true"></span><p>Comprobando sesión…</p></div>`
      : estado.sinConfig
        ? `<div class="aviso ambar">Falta <code>admin-web/js/firebase-config.js</code>. Copia <code>firebase-config.example.js</code> y pega la configuración web del proyecto.</div>`
        : `<form id="form-login" class="login-form">
            <label class="login-campo" for="login-correo">
              <span class="login-etiqueta">Correo</span>
              <span class="login-entrada">${icono("correo")}<input id="login-correo" type="email" autocomplete="username" placeholder="nombre@utez.edu.mx" required></span>
            </label>
            <label class="login-campo" for="login-clave">
              <span class="login-etiqueta">Contraseña</span>
              <span class="login-entrada">${icono("candado")}<input id="login-clave" type="password" autocomplete="current-password" placeholder="Tu contraseña" required>
                <button type="button" class="login-ojo" data-accion="clave-ver" aria-label="Mostrar u ocultar la contraseña">${icono("ojo")}</button></span>
            </label>
            ${estado.errorLogin ? `<div class="login-error" role="alert">${icono("alerta")}<span>${esc(estado.errorLogin)}</span></div>` : ""}
            <button class="boton login-boton" type="submit" ${estado.procesando ? "disabled" : ""}>${estado.procesando ? "Entrando…" : "Entrar"}</button>
          </form>`;
    return `<main class="sesion">
      <section class="login-tarjeta">
        <img class="logo-sesion" src="img/logo-utez.png" alt="UTEZ, Universidad Tecnológica Emiliano Zapata del Estado de Morelos">
        <h1>Panel de administración</h1>
        <p class="login-sub">Transporte estudiantil</p>
        ${cuerpoSesion}
      </section>
      <p class="login-pie">Solo para personal autorizado</p>
    </main>`;
  }
  const soloSoporte = estado.perfil.esSoporte;
  const nav = (soloSoporte ? [["/soporte", "Soporte", "chat"]] : [
    ["/", "Dashboard", "grid"],
    ["/monitoreo", "Monitoreo", "mapa"],
    ["/salidas", "Salidas", "cal"],
    ["/rutas", "Rutas y paradas", "ruta"],
    ["/incidencias", "Incidencias", "alerta"],
    ["/soporte", "Soporte", "chat"],
    ["/verificaciones", "Verificaciones", "check"],
    ["/usuarios", "Usuarios", "user"],
    ["/unidades", "Unidades", "bus"],
    ["/tarifas", "Tarifas", "dinero"],
    ["/auditoria", "Auditoría", "lista"],
  ]).map(([href, etiqueta, ico]) => `<a class="${seccion === href ? "activa" : ""}" href="#${href}" title="${etiqueta}" aria-label="${etiqueta}">${icono(ico)}<span class="etq">${etiqueta}</span><span class="etq-min" aria-hidden="true">${ABREVIATURAS[href] || etiqueta}</span></a>`).join("");

  const verPendientes = pendientes();
  const incAbiertas = estado.incidencias.filter((x) => x.estado === "Abierto");
  const sinRegreso = estado.salidas.filter((x) => x.regresoAuto && x.fecha === hoyISO());
  const totalAvisos = verPendientes.length + incAbiertas.length + sinRegreso.length;
  const filaAviso = (href, ico, titulo, detalle) => `<a class="aviso-fila" href="${esc(href)}"><span class="aviso-ico">${icono(ico)}</span><span class="aviso-txt"><strong>${esc(titulo)}</strong><small>${esc(detalle)}</small></span></a>`;
  const panelAvisos = estado.campana
    ? `<div class="panel-avisos" role="dialog" aria-label="Notificaciones">
        <div class="panel-avisos-cab"><strong>Notificaciones</strong><span>${totalAvisos ? `${totalAvisos} sin atender` : "Todo al día"}</span></div>
        ${verPendientes.slice(0, 4).map((x) => filaAviso(`#/verificaciones/${x.id}`, "check", `Verificar a ${x.nombre}`, `${x.rol} · solicitud ${x.folio ?? x.id}`)).join("")}
        ${incAbiertas.slice(0, 4).map((x) => filaAviso(`#/incidencias/${x.id}`, "alerta", `${x.categoria} · ${x.id}`, `${x.ruta || "Sin ruta"} · ${x.autor || ""}`)).join("")}
        ${sinRegreso.slice(0, 4).map((x) => filaAviso(`#/salidas/${x.id}`, "cal", `Sin regreso · ${x.ruta}`, x.regresoAuto.texto)).join("")}
        ${totalAvisos ? "" : `<p class="aviso-vacio">No hay verificaciones ni incidencias pendientes.</p>`}
        ${verPendientes.length > 4 ? `<a class="aviso-mas" href="#/verificaciones">Ver las ${verPendientes.length} verificaciones</a>` : ""}
        ${incAbiertas.length > 4 ? `<a class="aviso-mas" href="#/incidencias">Ver las ${incAbiertas.length} incidencias</a>` : ""}
      </div>`
    : "";
  const campana = `<div class="avisos-global"><button class="campana" data-accion="campana" aria-label="Notificaciones" aria-expanded="${estado.campana}">${icono("campana")}${totalAvisos ? '<i class="punto-aviso"></i>' : ""}</button>${panelAvisos}</div>`;

  const c = estado.confirmar;
  const confirmacion = c
    ? modal(c.titulo, `<p>${esc(c.mensaje)}</p>
        <div class="modal-pie">
          <button type="button" class="boton-linea" data-accion="confirmar-no">Cancelar</button>
          <button type="button" class="${c.peligro ? "boton-rojo" : "boton"}" data-accion="confirmar-si">${esc(c.etiqueta || "Aceptar")}</button>
        </div>`, "confirmar-no")
    : "";
  return `<div class="app ${estado.barraMin ? "barra-min" : ""}">
    <aside class="barra ${estado.menu ? "abierta" : ""}">
      <a class="marca" href="#/" aria-label="Ir al inicio"><img class="logo-completo" src="img/logo-utez.png" alt="UTEZ"><img class="logo-mini" src="img/favicon-180.png" alt="UTEZ"></a>
      <nav class="nav">${nav}</nav>
      <div class="pie-barra">
        <div class="barra-acciones">
          <button class="barra-btn" data-accion="barra-min" title="${estado.barraMin ? "Expandir menú" : "Minimizar menú"}" aria-label="${estado.barraMin ? "Expandir el menú" : "Minimizar el menú"}" aria-expanded="${!estado.barraMin}">${icono(estado.barraMin ? "dobleDer" : "dobleIzq")}</button>
          <button class="barra-btn" data-accion="pantalla-completa" title="${document.fullscreenElement ? "Salir de pantalla completa" : "Pantalla completa"}" aria-label="${document.fullscreenElement ? "Salir de pantalla completa" : "Pantalla completa"}">${icono(document.fullscreenElement ? "pantallaSalir" : "pantalla")}</button>
          <button class="barra-btn peligro" data-accion="salir" title="Cerrar sesión" aria-label="Cerrar sesión">${icono("cerrarSesion")}</button>
        </div>
        <a class="quien" href="#/perfil" title="Mi perfil">${esc(estado.perfil.corto)}<small>${esc(estado.perfil.rol)} · Mi perfil</small></a>
      </div>
    </aside>
    <div class="principal">
      <header class="tope">
        <button class="menu-movil campana" data-accion="menu" aria-label="Abrir menú">☰</button>
        <h1 class="titulo-tope">${esc(titulo)}</h1>
        ${htmlBusqueda()}
        <div class="tope-der">
          ${soloSoporte ? "" : menuNuevo()}
          ${campana}
          <a class="avatar" href="#/perfil">${esc(estado.perfil.iniciales)}</a>
        </div>
      </header>
      <div class="contenido">${cuerpo}</div>
    </div>
  </div>${confirmacion}${estado.aviso ? `<div class="aviso-flotante" role="status">${esc(estado.aviso)}</div>` : ""}`;
}
