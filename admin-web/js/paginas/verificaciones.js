import { FB } from "../firebase.js";
import { urlSegura } from "../seguro.js";
import { estado } from "../estado.js";
import { shell } from "../layout.js";
import { pintar } from "../render.js";
import { encabezado, esc, parseRuta, pendientes, punto } from "../util.js";

export function paginaVerificaciones() {
  const f = estado.filtros.verificaciones;
  const lista = estado.verificaciones.filter((item) => {
    const texto = `${item.folio ?? item.id} ${item.nombre} ${item.matricula} ${item.correo}`.toLowerCase();
    const coincide = texto.includes(f.texto.toLowerCase());
    const rol = f.rol === "todos" || item.rol === f.rol;
    const tab = item.estado === f.tab;
    return coincide && rol && tab;
  });
  const cuerpo = `
    ${encabezado("Verificaciones", "Valida documentos y habilita el acceso de estudiantes y operadores.")}
    <div class="pastillas">
      <button class="pastilla ${f.tab === "Pendiente" ? "activa" : ""}" data-accion="tab-ver" data-tab="Pendiente">Pendientes · ${pendientes().length}</button>
      <button class="pastilla ${f.tab === "Aprobada" ? "activa" : ""}" data-accion="tab-ver" data-tab="Aprobada">Aprobadas · ${estado.conteos.aprobadas}</button>
      <button class="pastilla ${f.tab === "Rechazada" ? "activa" : ""}" data-accion="tab-ver" data-tab="Rechazada">Rechazadas · ${estado.conteos.rechazadas}</button>
    </div>
    <div class="herramientas">
      <label class="buscar">Buscar <input id="busca-ver" data-filtro="verificaciones" placeholder="Nombre, matrícula o solicitud" value="${esc(f.texto)}"></label>
      <select class="campo" data-filtro="ver-rol">
        <option value="todos" ${f.rol === "todos" ? "selected" : ""}>Todos los roles</option>
        <option value="Estudiante" ${f.rol === "Estudiante" ? "selected" : ""}>Estudiante</option>
        <option value="Operador" ${f.rol === "Operador" ? "selected" : ""}>Operador</option>
      </select>
    </div>
    <div class="tarjeta tabla-caja"><table>
      <thead><tr><th>Solicitud</th><th>Solicitante</th><th>Rol</th><th>Documento</th><th>Recibida</th><th>Estado</th></tr></thead>
      <tbody>${lista.map((item) => `<tr class="fila" data-accion="ir" data-href="#/verificaciones/${item.id}"><td>${esc(item.folio ?? item.id)}</td><td>${esc(item.nombre)}</td><td>${esc(item.rol)}</td><td>${esc(item.documento)}</td><td>${esc(item.recibida)}</td><td>${punto(item.estado)}</td></tr>`).join("") || `<tr><td colspan="6">Ninguna solicitud coincide con la búsqueda.</td></tr>`}</tbody>
    </table></div>
    <p class="pie-tabla"><span>${lista.length} registros · Página 1 de 1</span></p>
    <div class="aviso">Revisión individual. Abre una solicitud para comparar los datos, revisar el documento y registrar tu decisión.</div>`;
  return shell("Transporte Exclusivo Estudiantil / Verificaciones", "/verificaciones", cuerpo);
}

export function bloqueCredencial(item) {
  const c = estado.credencial;
  if (c.uid !== item.uid || c.estado === "cargando" || !c.estado) return `<p class="nota">Cargando credencial…</p>`;
  if (c.estado === "error") return `<p class="error">No se pudo cargar la credencial. Revisa tu conexión y los permisos.</p>`;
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

export function paginaDetalleVerificacion(id) {
  const item = estado.verificaciones.find((v) => v.id === id);
  if (!item) return shell("Verificaciones", "/verificaciones", `<p>No está la solicitud ${esc(id)}.</p>`);
  const pendiente = item.estado === "Pendiente";
  const esOperador = item.rol === "Operador";
  const puedeAprobar = pendiente && !estado.procesando && (!esOperador || expedienteCompleto());
  const cuerpo = `
    <p class="sub"><a href="#/verificaciones">Verificaciones</a> / ${esc(item.nombre)} · Recibida el ${esc(item.recibida)}.</p>
    ${encabezado(`Solicitud ${esc(item.folio ?? item.id)}`, "")}
    <div class="dos">
      <section class="tarjeta">
        <div class="bloque-titulo"><strong>${esOperador ? "Expediente" : "Credencial"}</strong><span>${esc(item.documento)}</span></div>
        ${esOperador ? bloqueExpediente(item) : bloqueCredencial(item)}
        <div class="aviso">Acceso restringido. La documentación solo se utiliza para revisar la elegibilidad del solicitante.</div>
      </section>
      <aside class="lateral">
        <section class="tarjeta">
          ${punto(item.estado)}
          <h2>Datos de la solicitud</h2>
          <p>Rol · ${esc(item.rol)}</p>
          <p>Matrícula · ${esc(item.matricula)}</p>
          <p>${esc(item.correo)}</p>
          ${item.motivo ? `<p class="nota">Motivo de rechazo · ${esc(item.motivo)}</p>` : ""}
        </section>
        <section class="tarjeta">
          <h2>Registrar decisión</h2>
          <p class="nota">Solo administración puede aprobar o rechazar. Una cuenta pendiente no puede reservar ni iniciar recorridos.</p>
          <div class="grupo-campo">
            <label for="motivo">Motivo de rechazo</label>
            <select id="motivo" ${pendiente ? "" : "disabled"}>
              ${DATOS.motivosRechazo.map((motivo) => `<option>${esc(motivo)}</option>`).join("")}
            </select>
            <p class="nota">Se requiere únicamente al rechazar.</p>
          </div>
          ${esOperador && pendiente && !expedienteCompleto() ? `<p class="nota">Para aprobar al operador, primero aprueba licencia, INE, foto de frente y psicométrico.</p>` : ""}
          <button class="boton boton-ancho" data-accion="aprobar" data-id="${esc(item.id)}" ${puedeAprobar ? "" : "disabled"}>Aprobar verificación</button>
          <button class="boton-rojo" style="margin-top:8px" data-accion="rechazar" data-id="${esc(item.id)}" ${pendiente && !estado.procesando ? "" : "disabled"}>Rechazar solicitud</button>
        </section>
      </aside>
    </div>`;
  return shell("Transporte Exclusivo Estudiantil / Verificaciones", "/verificaciones", cuerpo);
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
  } catch {
    estado.credencial = { uid, estado: "error", urls: [] };
  }
  pintar();
}
