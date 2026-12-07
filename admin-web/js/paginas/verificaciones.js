import { FB } from "../firebase.js";
import { urlSegura } from "../seguro.js";
import { estado } from "../estado.js";
import { paginar } from "../paginador.js";
import { shell } from "../layout.js";
import { pintar } from "../render.js";
import { celdaPersona, encabezado, esc, ficha, modal, parseRuta, pendientes, punto } from "../util.js";

export function paginaVerificaciones() {
  const f = estado.filtros.verificaciones;
  const lista = estado.verificaciones.filter((item) => {
    const texto = `${item.folio ?? item.id} ${item.nombre} ${item.matricula} ${item.correo}`.toLowerCase();
    const coincide = texto.includes(f.texto.toLowerCase());
    const rol = f.rol === "todos" || item.rol === f.rol;
    const tab = item.estado === f.tab;
    return coincide && rol && tab;
  });
  const pag = paginar("verificaciones", lista);
  const cuerpo = `
    ${encabezado("Verificaciones", "Valida documentos y habilita el acceso de estudiantes y operadores.")}
    <div class="pastillas">
      ${[["Pendiente", `Pendientes · ${pendientes().length}`], ["Aprobada", `Aprobadas · ${estado.conteos.aprobadas}`], ["Rechazada", `Rechazadas · ${estado.conteos.rechazadas}`]].map(([tab, texto]) => `<button class="chip ${f.tab === tab ? "activa" : ""}" data-accion="tab-ver" data-tab="${tab}">${texto}</button>`).join("")}
      <span class="divisor" aria-hidden="true"></span>
      ${[["todos", "Todos"], ["Operador", "Operador"], ["Estudiante", "Estudiante"]].map(([rol, texto]) => `<button class="chip ${f.rol === rol ? "activa" : ""}" data-accion="tab-ver-rol" data-rol="${rol}">${texto}</button>`).join("")}
    </div>
    <div class="herramientas">
      <label class="buscar">Buscar <input id="busca-ver" data-filtro="verificaciones" placeholder="Nombre, matrícula o solicitud" value="${esc(f.texto)}"></label>
    </div>
    <div class="tarjeta tabla-caja"><table>
      <thead><tr><th>Solicitud</th><th>Solicitante</th><th>Rol</th><th>Documento</th><th>Recibida</th><th>Estado</th></tr></thead>
      <tbody>${pag.filas.map((item) => `<tr class="fila" data-accion="ir" data-href="#/verificaciones/${item.id}"><td>${esc(item.folio ?? item.id)}</td><td>${celdaPersona(item.nombre)}</td><td>${esc(item.rol)}</td><td>${esc(item.documento)}</td><td>${esc(item.recibida)}</td><td>${punto(item.estado)}</td></tr>`).join("") || `<tr><td colspan="6">Ninguna solicitud coincide con la búsqueda.</td></tr>`}</tbody>
    </table></div>
    ${pag.pie}`;
  return shell("Verificaciones", "/verificaciones", cuerpo);
}

export function bloqueCredencial(item) {
  const c = estado.credencial;
  if (c.uid !== item.uid || c.estado === "cargando" || !c.estado) return `<p class="nota">Cargando credencial…</p>`;
  if (c.estado === "error") return `<p class="error">No se pudo cargar la credencial${c.codigo ? ` (${esc(c.codigo)})` : ""}. Revisa tu conexión y los permisos.</p>`;
  if (!c.urls.length) return `<p class="nota">El solicitante no ha subido su credencial.</p>`;
  return c.urls.map(urlSegura).filter(Boolean).map((url) => `<a href="${esc(url)}" target="_blank" rel="noopener"><img class="credencial" src="${esc(url)}" alt="Credencial de ${esc(item.nombre)}"></a>`).join("");
}

export const DOCUMENTOS = [
  ["licencia", "Licencia de conducir", true],
  ["ine", "INE", true],
  ["selfie", "Foto de frente", true],
  ["psicometrico", "Examen psicométrico", true],
  ["medico", "Examen médico", false],
  ["antecedentes", "Antecedentes no penales", false],
  ["domicilio", "Comprobante de domicilio", false],
];

export const ESTADO_DOC = { enRevision: "En revisión", aprobado: "Aprobado", rechazado: "Rechazado" };

export function expedienteCompleto() {
  const aprobados = new Set(estado.expediente.docs.filter((d) => d.estado === "aprobado").map((d) => d.tipo));
  return DOCUMENTOS.filter(([, , obligatorio]) => obligatorio).every(([tipo]) => aprobados.has(tipo));
}

export function bloqueExpediente(item) {
  const e = estado.expediente;
  if (e.uid !== item.uid || e.estado === "cargando" || !e.estado) return `<p class="nota">Cargando expediente…</p>`;
  if (e.estado === "error") return `<p class="error">No se pudo cargar el expediente. Revisa tu conexión y los permisos.</p>`;
  return DOCUMENTOS.map(([tipo, nombre, obligatorio]) => {
    const d = e.docs.find((x) => x.tipo === tipo);
    const titulo = `<strong>${esc(nombre)}</strong>${obligatorio ? "" : " <span class='nota'>(opcional)</span>"}`;
    if (!d) return `<div class="doc-expediente"><p>${titulo} · <span class="nota">Sin subir</span></p></div>`;
    const vence = d.vence ? ` · Vence ${esc(d.vence.toLocaleDateString("es-MX"))}` : "";
    const motivo = d.estado === "rechazado" && d.motivo ? `<p class="nota">Motivo · ${esc(d.motivo)}</p>` : "";
    const imagen = urlSegura(d.url) ? `<a href="${esc(urlSegura(d.url))}" target="_blank" rel="noopener"><img class="credencial" src="${esc(urlSegura(d.url))}" alt="${esc(nombre)} de ${esc(item.nombre)}"></a>` : `<p class="nota">No se pudo abrir la imagen.</p>`;
    const acciones = d.estado === "enRevision"
      ? `<div class="grupo-campo"><label for="motivo-${tipo}">Motivo si se rechaza</label><input id="motivo-${tipo}" placeholder="Ej. foto ilegible"></div>
         <button class="boton" data-accion="doc-aprobar" data-tipo="${tipo}" ${estado.procesando ? "disabled" : ""}>Aprobar documento</button>
         <button class="boton-rojo" style="margin-top:8px" data-accion="doc-rechazar" data-tipo="${tipo}" ${estado.procesando ? "disabled" : ""}>Rechazar documento</button>`
      : "";
    return `<div class="doc-expediente" style="margin-bottom:16px"><p>${titulo} · ${punto(ESTADO_DOC[d.estado] || d.estado)}${vence}</p>${motivo}${imagen}${acciones}</div>`;
  }).join("");
}

const OTRO = "__otro__";

function modalRechazo(item) {
  const r = estado.rechazo;
  if (!r.abierto || r.id !== item.id) return "";
  const motivos = [...DATOS.motivosRechazo, "Otro"];
  return modal("Rechazar solicitud", `
    <p class="nota">${esc(item.nombre)} · ${esc(item.rol)}</p>
    <div class="grupo-campo" style="margin-top:12px"><label for="rechazo-motivo">Motivo</label>
      <select id="rechazo-motivo" data-filtro="rechazo-motivo">
        ${motivos.map((m) => { const v = m === "Otro" ? OTRO : m; return `<option value="${esc(v)}" ${r.motivo === v ? "selected" : ""}>${esc(m)}</option>`; }).join("")}
      </select>
    </div>
    ${r.motivo === OTRO ? `<div class="grupo-campo"><label for="rechazo-otro">Escribe el motivo</label><textarea id="rechazo-otro" data-filtro="rechazo-otro" placeholder="Explica por qué se rechaza">${esc(r.otro)}</textarea></div>` : ""}
    <div class="modal-pie">
      <button type="button" class="boton-linea" data-accion="rechazo-cerrar">Cancelar</button>
      <button type="button" class="boton-rojo" data-accion="rechazo-confirmar" ${estado.procesando ? "disabled" : ""}>Rechazar solicitud</button>
    </div>`, "rechazo-cerrar");
}

export function paginaDetalleVerificacion(id) {
  const item = estado.verificaciones.find((v) => v.id === id);
  if (!item) return shell("Verificaciones", "/verificaciones", `<p>No está la solicitud ${esc(id)}.</p>`);
  const pendiente = item.estado === "Pendiente";
  const esOperador = item.rol === "Operador";
  const puedeAprobar = pendiente && !estado.procesando && (!esOperador || expedienteCompleto());
  const cuerpo = `
    <a class="volver" href="#/verificaciones">‹ Verificaciones</a>
    <div class="dos">
      <section class="tarjeta">
        <div class="ficha-solicitante">
          <h2>${esc(item.nombre)}</h2>
          <p>Recibida el ${esc(item.recibida)} · ${esc(item.documento)}</p>
        </div>
        <div class="bloque-titulo"><strong>${esOperador ? "Expediente" : "Credencial"}</strong></div>
        ${esOperador ? bloqueExpediente(item) : bloqueCredencial(item)}
      </section>
      <aside class="lateral">
        <section class="tarjeta">
          ${punto(item.estado)}
          <h2>Datos de la solicitud</h2>
          ${ficha([["Rol", esc(item.rol)], ["Matrícula", esc(item.matricula)], ["Correo", esc(item.correo)]])}
          ${item.motivo ? `<p class="nota">Motivo de rechazo · ${esc(item.motivo)}</p>` : ""}
        </section>
        <section class="tarjeta">
          <h2>Registrar decisión</h2>
          ${esOperador && pendiente && !expedienteCompleto() ? `<p class="nota">Para aprobar al operador, primero aprueba licencia, INE, foto de frente y psicométrico.</p>` : ""}
          <button class="boton boton-ancho" data-accion="aprobar" data-id="${esc(item.id)}" ${puedeAprobar ? "" : "disabled"}>Aprobar verificación</button>
          <button class="boton-rojo" style="margin-top:8px" data-accion="rechazar" data-id="${esc(item.id)}" ${pendiente && !estado.procesando ? "" : "disabled"}>Rechazar solicitud</button>
        </section>
      </aside>
    </div>
    ${modalRechazo(item)}`;
  return shell(`Solicitud ${item.folio ?? item.id}`, "/verificaciones", cuerpo);
}

export async function cargarVerificaciones() {
  try {
    estado.verificaciones = await FB.listarVerificaciones();
  } catch {
    estado.aviso = "No se pudieron cargar las verificaciones.";
  }
  estado.conteos.aprobadas = estado.verificaciones.filter((v) => v.estado === "Aprobada").length;
  estado.conteos.rechazadas = estado.verificaciones.filter((v) => v.estado === "Rechazada").length;
}

export async function cargarExpediente() {
  const { partes } = parseRuta();
  if (!estado.sesion || partes[0] !== "verificaciones" || !partes[1]) return;
  const uid = decodeURIComponent(partes[1]);
  const item = estado.verificaciones.find((v) => v.uid === uid);
  if (!item || item.rol !== "Operador") return;
  estado.expediente = { uid, estado: "cargando", docs: [] };
  try {
    estado.expediente = { uid, estado: "listo", docs: await FB.listarExpediente(uid) };
  } catch {
    estado.expediente = { uid, estado: "error", docs: [] };
  }
  pintar();
}

export async function cargarCredencial() {
  const { partes } = parseRuta();
  if (!estado.sesion || partes[0] !== "verificaciones" || !partes[1]) return;
  const uid = decodeURIComponent(partes[1]);
  if (estado.credencial.uid === uid && estado.credencial.estado !== "error") return;
  estado.credencial = { uid, estado: "cargando", urls: [] };
  try {
    estado.credencial = { uid, estado: "listo", urls: await FB.urlsCredencial(uid) };
  } catch (error) {
    console.error("Credencial", error);
    estado.credencial = { uid, estado: "error", urls: [], codigo: error?.code || "" };
  }
  pintar();
}
