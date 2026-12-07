import { estado } from "./estado.js";
import { esc, icono, pendientes } from "./util.js";

export function shell(titulo, seccion, cuerpo) {
  if (!estado.sesion) {
    const cuerpoSesion = estado.cargandoSesion
      ? `<p class="sub">Comprobando sesión…</p>`
      : estado.sinConfig
        ? `<p class="sub">Falta <code>admin-web/js/firebase-config.js</code>. Copia <code>firebase-config.example.js</code> y pega la configuración web del proyecto.</p>`
        : `<p class="sub">Entra con tu cuenta de administración.</p>
          <form id="form-login" class="grupo-campo" style="margin-top:16px">
            <label for="login-correo">Correo</label><input id="login-correo" type="email" autocomplete="username" required>
            <label for="login-clave" style="margin-top:8px">Contraseña</label><input id="login-clave" type="password" autocomplete="current-password" required>
            ${estado.errorLogin ? `<p class="error" role="alert">${esc(estado.errorLogin)}</p>` : ""}
            <button class="boton" type="submit" style="margin-top:16px" ${estado.procesando ? "disabled" : ""}>Entrar</button>
          </form>`;
    return `<main class="sesion"><section class="tarjeta">
      <p class="marca"><span></span> UTEZ</p>
      <h1>Panel de administración</h1>
      ${cuerpoSesion}
    </section></main>`;
  }
  const soloSoporte = estado.perfil.esSoporte;
  const nav = (soloSoporte ? [["/soporte", "Soporte", "chat"]] : [
    ["/", "Dashboard", "grid"],
    ["/verificaciones", "Verificaciones", "check"],
    ["/rutas", "Rutas y paradas", "ruta"],
    ["/salidas", "Salidas", "cal"],
    ["/incidencias", "Incidencias", "alerta"],
    ["/usuarios", "Usuarios", "user"],
    ["/unidades", "Unidades", "bus"],
    ["/auditoria", "Auditoría", "lista"],
    ["/monitoreo", "Monitoreo", "mapa"],
    ["/tarifas", "Tarifas", "dinero"],
    ["/soporte", "Soporte", "chat"],
  ]).map(([href, etiqueta, ico]) => `<a class="${seccion === href ? "activa" : ""}" href="#${href}">${icono(ico)} ${etiqueta}</a>`).join("");

  const campana = estado.campana
    ? `<div class="tarjeta" style="position:absolute;right:28px;top:68px;width:320px;z-index:3">
        <h2>Verificaciones pendientes</h2>
        ${pendientes().slice(0, 4).map((item) => `<a class="item-atencion" href="#/verificaciones/${item.id}"><strong>${esc(item.nombre)}</strong><span>${esc(item.rol)} · ${esc(item.id)}</span></a>`).join("") || "<p>No hay solicitudes pendientes.</p>"}
      </div>`
    : "";

  return `<div class="app">
    <aside class="barra ${estado.menu ? "abierta" : ""}">
      <div class="marca"><span></span> UTEZ</div>
      <p class="kicker">Transporte estudiantil</p>
      <p class="grupo">ADMINISTRACIÓN</p>
      <nav class="nav">${nav}</nav>
      <div class="pie-barra">
        <a href="#/ayuda">Ayuda</a>
        <a class="quien" href="#/perfil">${esc(estado.perfil.corto)}<small>${esc(estado.perfil.rol)} · Mi perfil</small></a>
      </div>
    </aside>
    <div class="principal">
      <header class="tope">
        <button class="menu-movil campana" data-accion="menu" aria-label="Abrir menú">☰</button>
        <div class="miga">${esc(titulo)}</div>
        <div class="tope-der">
          <span>Verificaciones con datos reales</span>
          <button class="campana" data-accion="campana" aria-label="Avisos">${icono("campana")}<i class="punto-aviso"></i></button>
          <a class="avatar" href="#/perfil">${esc(estado.perfil.iniciales)}</a>
        </div>
      </header>
      ${campana}
      <div class="contenido">${cuerpo}</div>
    </div>
  </div>${estado.aviso ? `<div class="aviso-flotante" role="status">${esc(estado.aviso)}</div>` : ""}`;
}
