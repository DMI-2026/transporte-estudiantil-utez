import { FB } from "../firebase.js";
import { estado } from "../estado.js";
import { shell } from "../layout.js";
import { encabezado, esc, punto } from "../util.js";

export function paginaUsuarios() {
  if (estado.usuariosCargando) {
    return shell("Transporte Exclusivo Estudiantil / Usuarios", "/usuarios", "<p class='nota'>Cargando usuarios…</p>");
  }
  const f = estado.filtros.usuarios;
  const lista = estado.usuarios.filter((usuario) => {
    const tab = f.tab === "todos"
      || (f.tab === "Estudiante" && usuario.rol === "Estudiante")
      || (f.tab === "Operador" && usuario.rol === "Operador")
      || (f.tab === "Administradora" && usuario.rol === "Administradora");
    const rol = f.rol === "todos" || usuario.rol === f.rol;
    const ver = f.verificacion === "todas" || usuario.verificacion === f.verificacion;
    const texto = `${usuario.nombre} ${usuario.correo} ${usuario.identificador}`.toLowerCase().includes(f.texto.toLowerCase());
    return tab && rol && ver && texto;
  });
  const nEst = estado.usuarios.filter((u) => u.rol === "Estudiante").length;
  const nOp = estado.usuarios.filter((u) => u.rol === "Operador").length;
  const nAdm = estado.usuarios.filter((u) => u.rol === "Administradora").length;
  const chips = [
    ["todos", `Todos · ${estado.usuarios.length}`],
    ["Estudiante", `Estudiantes · ${nEst}`],
    ["Operador", `Operadores · ${nOp}`],
    ["Administradora", `Administración · ${nAdm}`],
  ].map(([tab, etiqueta]) => `<button class="chip ${f.tab === tab ? "activa" : ""}" data-accion="tab-usuario" data-tab="${tab}">${etiqueta}</button>`).join("");
  const cuerpo = `
    ${encabezado("Usuarios", "Consulta perfiles, roles y el estado de acceso al servicio.")}
    <div class="pastillas">${chips}</div>
    <div class="herramientas">
      <label class="buscar">Buscar <input id="busca-usuario" data-filtro="usuarios" placeholder="Nombre, correo o identificador" value="${esc(f.texto)}"></label>
      <select class="campo" data-filtro="usr-rol"><option value="todos">Todos los roles</option><option ${f.rol === "Estudiante" ? "selected" : ""}>Estudiante</option><option ${f.rol === "Operador" ? "selected" : ""}>Operador</option><option ${f.rol === "Administradora" ? "selected" : ""}>Administradora</option></select>
      <select class="campo" data-filtro="usr-ver"><option value="todas">Toda verificación</option><option ${f.verificacion === "Aprobada" ? "selected" : ""}>Aprobada</option><option ${f.verificacion === "Pendiente" ? "selected" : ""}>Pendiente</option><option ${f.verificacion === "Rechazada" ? "selected" : ""}>Rechazada</option></select>
    </div>
    <div class="tarjeta tabla-caja"><table>
      <thead><tr><th>Nombre</th><th>Identificador</th><th>Correo</th><th>Rol</th><th>Acceso</th><th>Verificación</th></tr></thead>
      <tbody>${lista.map((usuario) => `<tr class="fila" data-accion="ir" data-href="#/usuarios/${encodeURIComponent(usuario.id)}"><td>${esc(usuario.nombre)}</td><td>${esc(usuario.identificador)}</td><td>${esc(usuario.correo)}</td><td>${esc(usuario.rol)}</td><td>${punto(usuario.acceso)}</td><td>${punto(usuario.verificacion)}</td></tr>`).join("") || `<tr><td colspan="6">Ningún usuario coincide.</td></tr>`}</tbody>
    </table></div>
    <p class="pie-tabla"><span>${lista.length} de ${estado.usuarios.length} usuarios</span></p>`;
  return shell("Transporte Exclusivo Estudiantil / Usuarios", "/usuarios", cuerpo);
}

export function paginaDetalleUsuario(id) {
  const usuario = estado.usuarios.find((item) => item.id === decodeURIComponent(id));
  if (!usuario) return shell("Usuarios", "/usuarios", "<p>No está ese usuario.</p>");
  const cuerpo = `
    <p class="sub"><a href="#/usuarios">Usuarios</a> / ${esc(usuario.rol)} · ${esc(usuario.identificador)}</p>
    ${encabezado(esc(usuario.nombre), "")}
    <div class="dos">
      <section class="tarjeta">
        <span class="chip activa">Cuenta ${esc(usuario.verificacion.toLowerCase())}</span>
        <h2>Información general</h2>
        <p>Identificador · ${esc(usuario.identificador)}</p>
        <p>Correo institucional<br>${esc(usuario.correo)}</p>
        <p>Carrera<br>${esc(usuario.carrera)}</p>
        <p class="nota">Registro · ${esc(usuario.registro)}</p>
        <p class="nota">Aprobación · ${esc(usuario.aprobacion)}</p>
        <p>Teléfono<br>${esc(usuario.telefono)}</p>
        <p>Rol<br>${esc(usuario.rol)}</p>
        <p>Estado<br>${esc(usuario.verificacion)}</p>
        <p>Documentación<br>${esc(usuario.documento)}</p>
        <p>Contacto de emergencia<br>${esc(usuario.emergencia)}</p>
        <a class="boton-linea" href="#/verificaciones">Ver verificaciones</a>
      </section>
    </div>`;
  return shell("Transporte Exclusivo Estudiantil / Usuarios", "/usuarios", cuerpo);
}

export function paginaPerfil() {
  const p = estado.perfil;
  const cuerpo = `
    ${encabezado("Mi perfil", "Administra tus datos de contacto y la seguridad de tu cuenta.")}
    <div class="dos">
      <div>
        <section class="tarjeta">
          <h2>Datos administrativos</h2>
          <div class="fila-form">
            <div class="grupo-campo"><label>Nombre completo *</label><input id="per-nombre" value="${esc(p.nombre)}"></div>
            <div class="grupo-campo"><label>Rol</label><input value="${esc(p.rol)}" readonly></div>
          </div>
          <div class="grupo-campo"><label>Correo de acceso</label><input type="email" value="${esc(p.correo)}" readonly></div>
          <div class="grupo-campo"><label>Teléfono *</label><input id="per-tel" inputmode="tel" value="${esc(p.telefono)}"></div>
          <button class="boton" data-accion="guardar-perfil">Guardar datos</button>
        </section>
        <section class="tarjeta" style="margin-top:12px">
          <h2>Cambiar contraseña</h2>
          <div class="grupo-campo"><label>Contraseña actual</label><input id="per-actual" type="password" autocomplete="current-password"></div>
          <div class="fila-form">
            <div class="grupo-campo"><label>Nueva contraseña *</label><input id="per-nueva" type="password" autocomplete="new-password"></div>
            <div class="grupo-campo"><label>Confirmar contraseña *</label><input id="per-confirma" type="password" autocomplete="new-password"></div>
          </div>
          <p class="error" id="error-clave" hidden></p>
          <button class="boton-linea" data-accion="cambiar-clave">Actualizar contraseña</button>
        </section>
      </div>
      <aside class="lateral">
        <section class="tarjeta">
          <span class="chip activa">Cuenta aprobada</span>
          <h2>Acceso administrativo</h2>
          <p>Identificador · ${esc(p.identificador)}</p>
          <p class="nota">Último acceso · ${esc(p.ultimoAcceso)}</p>
          <p class="nota">Permisos: aprobar o rechazar cuentas; gestionar rutas, paradas, salidas, reservas, pagos y reportes. Solo administración tiene estos permisos.</p>
        </section>
        <div class="aviso">Protege tu cuenta. No compartas tu contraseña. Cierra sesión al terminar si usas un equipo compartido.</div>
        <a class="boton-linea boton-ancho" href="#/aviso">Aviso de privacidad</a>
        <a class="boton-linea boton-ancho" href="#/ayuda">Ayuda y soporte</a>
        <button class="boton-linea boton-ancho" data-accion="salir">Cerrar sesión</button>
      </aside>
    </div>`;
  return shell("Transporte Exclusivo Estudiantil / Perfil", "/perfil", cuerpo);
}

export async function cargarUsuarios() {
  estado.usuariosCargando = true;
  try {
    estado.usuarios = await FB.listarUsuarios();
  } catch {
    estado.aviso = "No se pudieron cargar los usuarios.";
    estado.usuarios = [];
  }
  estado.usuariosCargando = false;
}
