import { FB } from "../firebase.js";
import { urlSegura } from "../seguro.js";
import { estado } from "../estado.js";
import { paginar } from "../paginador.js";
import { shell } from "../layout.js";
import { celdaPersona, encabezado, esc, ficha, icono, modal, punto } from "../util.js";

function modalEditar(usuario) {
  const f = estado.usuarioForm;
  if (!f || f.id !== usuario.id) return "";
  const estudiante = usuario.rol === "Estudiante";
  return modal("Editar datos", `
    <form id="form-usuario">
      <div class="fila-form">
        <div class="grupo-campo" style="grid-column:1/-1"><label for="usr-nombre">Nombre completo</label><input id="usr-nombre" value="${esc(usuario.nombre)}" required></div>
        <div class="grupo-campo"><label for="usr-tel">Teléfono</label><input id="usr-tel" inputmode="tel" value="${esc(usuario.telefono === "—" ? "" : usuario.telefono)}"></div>
        ${estudiante ? `<div class="grupo-campo"><label for="usr-matricula">Matrícula</label><input id="usr-matricula" value="${esc(usuario.matricula)}"></div>
        <div class="grupo-campo" style="grid-column:1/-1"><label for="usr-carrera">Carrera</label><input id="usr-carrera" value="${esc(usuario.carrera === "—" ? "" : usuario.carrera)}"></div>` : ""}
      </div>
      <p class="nota">El correo y el rol no se cambian desde aquí. Para restringir el acceso usa «Suspender acceso».</p>
      <div class="modal-pie"><button type="button" class="boton-linea" data-accion="usr-editar-cerrar">Cancelar</button><button class="boton" type="submit" ${estado.procesando ? "disabled" : ""}>Guardar cambios</button></div>
    </form>`, "usr-editar-cerrar");
}

function modalSuspender(usuario) {
  const su = estado.suspender;
  if (!su || su.id !== usuario.id) return "";
  return modal("Suspender acceso", `
    <p><strong>${esc(usuario.nombre)}</strong> no podrá iniciar sesión ni usar la app mientras esté suspendida. Sus sesiones abiertas se cerrarán en poco tiempo.</p>
    <div class="grupo-campo" style="margin-top:12px"><label for="susp-motivo">Motivo (obligatorio)</label><textarea id="susp-motivo" maxlength="300" placeholder="Por qué se suspende la cuenta" required></textarea></div>
    <div class="modal-pie"><button type="button" class="boton-linea" data-accion="usr-suspender-cerrar">Cancelar</button><button type="button" class="boton-rojo" data-accion="usr-suspender-confirmar" ${estado.procesando ? "disabled" : ""}>Suspender acceso</button></div>`, "usr-suspender-cerrar");
}

function modalSoporte() {
  const so = estado.soporte;
  if (!so.creando) return "";
  const enlace = urlSegura(so.enlace);
  return modal("Nueva cuenta", enlace
    ? `<p>La cuenta se creó. Envía este enlace a la persona para que ponga su contraseña:</p>
       <p><a class="boton-borde" href="${esc(enlace)}" target="_blank" rel="noopener">Enlace para la contraseña</a></p>
       <div class="modal-pie"><button type="button" class="boton" data-accion="soporte-cerrar">Listo</button></div>`
    : `<form id="form-soporte">
         <div class="fila-form">
           <div class="grupo-campo"><label for="sop-nombre">Nombre</label><input id="sop-nombre" required></div>
           <div class="grupo-campo"><label for="sop-correo">Correo</label><input id="sop-correo" type="email" required></div>
         </div>
         <div class="grupo-campo"><label for="sop-rol">Tipo de cuenta</label>
           <select id="sop-rol">
             <option value="administrador">Administrador</option>
             <option value="operador">Operador (alta extracurricular)</option>
             <option value="soporte" selected>Soporte</option>
           </select></div>
         <p class="nota">Administrador: acceso total al panel. Operador: queda aprobado sin pasar por el registro. Soporte: responde casos y puede cancelar salidas; no verifica cuentas ni ve ingresos.</p>
         <div class="modal-pie"><button type="button" class="boton-linea" data-accion="soporte-cerrar">Cancelar</button><button class="boton" type="submit" ${estado.procesando ? "disabled" : ""}>Crear cuenta</button></div>
       </form>`, "soporte-cerrar");
}

export function paginaUsuarios() {
  if (estado.usuariosCargando) {
    return shell("Usuarios", "/usuarios", "<p class='nota'>Cargando usuarios…</p>");
  }
  const f = estado.filtros.usuarios;
  const lista = estado.usuarios.filter((usuario) => {
    const tab = f.tab === "todos"
      || (f.tab === "Estudiante" && usuario.rol === "Estudiante")
      || (f.tab === "Operador" && usuario.rol === "Operador")
      || (f.tab === "Administradora" && usuario.rol === "Administradora")
      || (f.tab === "Soporte" && usuario.rol === "Soporte");
    const rol = f.rol === "todos" || usuario.rol === f.rol;
    const ver = f.verificacion === "todas" || (f.verificacion === "Suspendido" ? usuario.suspendido : usuario.verificacion === f.verificacion);
    const texto = `${usuario.nombre} ${usuario.correo} ${usuario.identificador}`.toLowerCase().includes(f.texto.toLowerCase());
    return tab && rol && ver && texto;
  });
  const nEst = estado.usuarios.filter((u) => u.rol === "Estudiante").length;
  const nOp = estado.usuarios.filter((u) => u.rol === "Operador").length;
  const nAdm = estado.usuarios.filter((u) => u.rol === "Administradora").length;
  const nSop = estado.usuarios.filter((u) => u.rol === "Soporte").length;
  const chips = [
    ["todos", `Todos · ${estado.usuarios.length}`],
    ["Estudiante", `Estudiantes · ${nEst}`],
    ["Operador", `Operadores · ${nOp}`],
    ["Administradora", `Administración · ${nAdm}`],
    ["Soporte", `Soporte · ${nSop}`],
  ].map(([tab, etiqueta]) => `<button class="chip ${f.tab === tab ? "activa" : ""}" data-accion="tab-usuario" data-tab="${tab}">${etiqueta}</button>`).join("");
  const pag = paginar("usuarios", lista);
  const cuerpo = `
    ${encabezado("Usuarios", "Consulta perfiles, roles y el estado de acceso al servicio.")}
    <div class="pastillas">${chips}</div>
    <div class="herramientas">
      <label class="buscar">Buscar <input id="busca-usuario" data-filtro="usuarios" placeholder="Nombre, correo o identificador" value="${esc(f.texto)}"></label>
      <select class="campo" data-filtro="usr-rol"><option value="todos">Todos los roles</option><option ${f.rol === "Estudiante" ? "selected" : ""}>Estudiante</option><option ${f.rol === "Operador" ? "selected" : ""}>Operador</option><option ${f.rol === "Administradora" ? "selected" : ""}>Administradora</option></select>
      <select class="campo" data-filtro="usr-ver"><option value="todas">Todos los estados</option><option ${f.verificacion === "Aprobada" ? "selected" : ""}>Aprobada</option><option ${f.verificacion === "Pendiente" ? "selected" : ""}>Pendiente</option><option ${f.verificacion === "Rechazada" ? "selected" : ""}>Rechazada</option><option ${f.verificacion === "Suspendido" ? "selected" : ""}>Suspendido</option></select>
    </div>
    <div class="tarjeta tabla-caja"><table>
      <thead><tr><th>Nombre</th><th>Identificador</th><th>Correo</th><th>Rol</th><th>Estado</th><th>Acciones</th></tr></thead>
      <tbody>${pag.filas.map((usuario) => `<tr class="fila" data-accion="ir" data-href="#/usuarios/${encodeURIComponent(usuario.id)}"><td>${celdaPersona(usuario.nombre)}</td><td>${esc(usuario.identificador)}</td><td>${esc(usuario.correo)}</td><td>${esc(usuario.rol)}</td><td>${punto(usuario.suspendido ? "Suspendido" : usuario.verificacion)}</td><td><a class="boton-icono" href="#/usuarios/${encodeURIComponent(usuario.id)}" data-accion="usr-editar" data-id="${esc(usuario.id)}" title="Editar datos" aria-label="Editar los datos de ${esc(usuario.nombre)}">${icono("editar")}</a></td></tr>`).join("") || `<tr><td colspan="6">Ningún usuario coincide.</td></tr>`}</tbody>
    </table></div>
    ${pag.pie}
    ${modalSoporte()}`;
  return shell("Usuarios", "/usuarios", cuerpo);
}

export function paginaDetalleUsuario(id) {
  const usuario = estado.usuarios.find((item) => item.id === decodeURIComponent(id));
  if (!usuario) return shell("Usuarios", "/usuarios", "<p>No está ese usuario.</p>");
  const iniciales = usuario.nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
  const seccion = (ico, titulo, pares) => `<section class="tarjeta seccion-usuario">
      <div class="seccion-cab"><span class="aviso-ico chico">${icono(ico)}</span><h2>${titulo}</h2></div>
      ${ficha(pares)}
    </section>`;
  const esEstudiante = usuario.rol === "Estudiante";
  // Solo estudiantes y operadores pasan por verificación; mientras no se aprueba, el acceso es limitado.
  const puedeSuspender = !["Administradora", "Administrador"].includes(usuario.rol) && usuario.id !== estado.perfil.uid;
  const sinVerificar = ["Estudiante", "Operador"].includes(usuario.rol) && usuario.verificacion !== "Aprobada";
  const cuerpo = `
    <a class="volver" href="#/usuarios">‹ Usuarios</a>
    <section class="tarjeta perfil-cabecera">
      <span class="avatar-grande">${esc(iniciales)}</span>
      <div class="perfil-datos">
        <h2>${esc(usuario.nombre)}</h2>
        <p>${esc(usuario.correo)}</p>
        <div class="perfil-etiquetas"><span class="chip">${esc(usuario.rol)}</span>${punto(usuario.verificacion)}${usuario.suspendido ? punto("Suspendido") : ""}</div>
      </div>
      <div class="perfil-acciones">
        <button class="boton-borde" data-accion="usr-editar" data-id="${esc(usuario.id)}">${icono("editar")} Editar datos</button>
        ${puedeSuspender ? (usuario.suspendido ? `<button class="boton" data-accion="usr-restablecer" data-id="${esc(usuario.id)}">${icono("escudo")} Restablecer acceso</button>` : `<button class="boton-borde-rojo" data-accion="usr-suspender" data-id="${esc(usuario.id)}">${icono("cerrar")} Suspender acceso</button>`) : ""}
      ${sinVerificar ? `<a class="${usuario.verificacion === "Pendiente" ? "boton" : "boton-borde"} perfil-accion" href="#/verificaciones/${encodeURIComponent(usuario.id)}">${icono("escudo")} ${usuario.verificacion === "Pendiente" ? "Revisar solicitud de verificación" : "Ver solicitud de verificación"}</a>` : ""}
      </div>
    </section>
    <div class="dos-iguales">
      ${seccion("user", "Datos personales", [["Identificador", esc(usuario.identificador)], [esEstudiante ? "Carrera" : "Puesto", esc(usuario.carrera)], ["Rol", esc(usuario.rol)], ["Teléfono", esc(usuario.telefono)]])}
      ${seccion("escudo", "Cuenta", [["Estado de verificación", esc(usuario.verificacion)], ["Acceso", esc(usuario.acceso)], ...(usuario.suspendido ? [["Motivo de la suspensión", esc(usuario.motivoSuspension)], ["Suspendida el", esc(usuario.suspendidoEn)]] : []), ["Registro", esc(usuario.registro)], ["Aprobación", esc(usuario.aprobacion)]])}
      ${seccion("correo", "Contacto", [["Correo institucional", esc(usuario.correo)], ["Teléfono", esc(usuario.telefono)]])}
      ${seccion("alerta", "Emergencia y documentos", [["Contacto de emergencia", esc(usuario.emergencia)], ["Documentación", esc(usuario.documento)]])}
    </div>
    ${modalEditar(usuario)}
    ${modalSuspender(usuario)}`;
  return shell(usuario.nombre, "/usuarios", cuerpo);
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
        <a class="boton-borde boton-ancho" href="#/aviso">Aviso de privacidad</a>
        <button class="boton-borde-rojo boton-ancho" data-accion="salir">Cerrar sesión</button>
      </aside>
    </div>`;
  return shell("Perfil", "/perfil", cuerpo);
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
