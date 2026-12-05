import { FB } from "./firebase.js";
import { mensajeError, urlSegura } from "./seguro.js";
import { ESTADOS_MAPA, estadoEnMapa, sumarKpis } from "./monitoreo.js";

const estado = {
  sesion: false,
  cargandoSesion: true,
  sinConfig: false,
  errorLogin: "",
  procesando: false,
  credencial: { uid: "", estado: "", urls: [] },
  expediente: { uid: "", estado: "", docs: [] },
  menu: false,
  campana: false,
  aviso: "",
  conteos: { aprobadas: 0, rechazadas: 0 },
  verificaciones: [],
  catalogoCargando: true,
  rutas: [],
  salidas: [],
  operadores: [],
  incidencias: [],
  incidenciasCargando: false,
  usuarios: [],
  usuariosCargando: false,
  tarifas: { cargando: false, regla: null, ingresos: null, dias: 7, error: "" },
  unidades: [],
  auditoria: { eventos: [], cargando: false, dias: 7, texto: "", accion: "todas", abierto: "" },
  unidad: { seleccion: "", detalle: null, borrador: null },
  soporte: { casos: [], dejar: null, seleccion: "", mensajes: [], dejarChat: null, filtro: "abiertos", enlace: "" },
  monitoreo: { salidas: [], dejar: null, seleccion: "", detalle: null, ruta: "todas", operador: "todos", kpis: [], dias: 7, mapa: null, capa: null, nodo: null },
  perfil: { ...DATOS.perfil },
  filtros: {
    verificaciones: { texto: "", rol: "todos", tab: "Pendiente" },
    salidas: { tab: "todas", texto: "", fecha: hoyISO(), ruta: "todas", seleccion: "" },
    incidencias: { texto: "", estado: "todos", tipo: "todos" },
    usuarios: { tab: "todos", texto: "", rol: "todos", verificacion: "todas" },
    rutas: { texto: "", seleccion: "" },
  },
  foco: "",
  borradorRuta: null,
  borradorSalida: null,
  comentario: "",
  resultado: "",
  claveSalida: "",
  claveNueva: "",
};

function hoyISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function esc(valor) {
  return String(valor ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function parseRuta() {
  const raw = (location.hash || "#/").slice(1) || "/";
  const partes = raw.split("/").filter(Boolean);
  return { partes, path: `/${partes.join("/")}` };
}

function icono(nombre) {
  const comun = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"';
  const trazos = {
    grid: `<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>`,
    check: `<circle cx="12" cy="12" r="8"/><path d="M8.5 12.5 11 15l4.5-5"/>`,
    ruta: `<circle cx="6" cy="7" r="2"/><circle cx="17" cy="17" r="2"/><path d="M8 8.5c4 1 5 6 8 7"/>`,
    cal: `<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>`,
    alerta: `<path d="M12 4 3 19h18L12 4z"/><path d="M12 10v4M12 16.5v.5"/>`,
    user: `<circle cx="12" cy="8" r="3"/><path d="M5 19c1.5-3 3.8-4.5 7-4.5S17.5 16 19 19"/>`,
    lista: `<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>`,
    bus: `<rect x="5" y="4" width="14" height="13" rx="2"/><path d="M5 11h14M8 20v-3M16 20v-3"/><circle cx="8.5" cy="14" r=".6"/><circle cx="15.5" cy="14" r=".6"/>`,
    chat: `<path d="M4 5h16v11H8l-4 4V5z"/><path d="M8 9h8M8 12h5"/>`,
    mapa: `<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>`,
    dinero: `<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9v.01M18 15v.01"/>`,
    campana: `<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16z"/><path d="M10 19a2 2 0 0 0 4 0"/>`,
  };
  return `<svg ${comun}>${trazos[nombre] || ""}</svg>`;
}

function punto(estadoTexto) {
  const clases = {
    pendiente: "pendiente",
    aprobada: "aprobada",
    rechazada: "rechazada",
    "en curso": "en-curso",
    programada: "programada",
    finalizada: "programada",
    borrador: "limitado",
    abierto: "abierto",
    "en revisión": "revision",
    cerrado: "cerrado",
    activo: "activo",
    inactivo: "inactivo",
    limitado: "limitado",
    abordada: "abordada",
    cancelada: "cancelada",
  };
  const clave = clases[String(estadoTexto).toLowerCase()] || "programada";
  return `<span class="estado"><i class="punto ${clave}"></i>${esc(estadoTexto)}</span>`;
}

function pendientes() {
  return estado.verificaciones.filter((item) => item.estado === "Pendiente");
}

function salidasDeHoy() {
  return estado.salidas.filter((item) => item.fecha === hoyISO());
}

function shell(titulo, seccion, cuerpo) {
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

function encabezado(titulo, sub, accion) {
  return `<div class="encabezado"><div><h1>${titulo}</h1><p class="sub">${sub}</p></div>${accion || ""}</div>`;
}

function paginaDashboard() {
  const hoy = salidasDeHoy();
  const enCurso = hoy.filter((item) => item.estado === "En curso").length;
  const reservados = hoy.reduce((suma, item) => suma + item.reservados, 0);
  const cupo = hoy.reduce((suma, item) => suma + item.capacidad, 0);
  const activas = estado.incidencias.filter((item) => item.estado !== "Cerrado");
  const abiertos = estado.incidencias.filter((item) => item.estado === "Abierto").length;
  const enRevision = estado.incidencias.filter((item) => item.estado === "En revisión").length;
  const cuerpo = `
    ${encabezado("Resumen del servicio", DATOS.actualizado, `<a class="boton" href="#/salidas/nueva">+ Crear salida</a>`)}
    <section class="metricas">
      <article class="tarjeta"><div class="etiqueta">Salidas de hoy ${icono("cal")}</div><div class="numero">${hoy.length}</div><p class="nota">${new Set(hoy.map((s) => s.rutaId)).size} rutas · ${enCurso} en curso</p></article>
      <article class="tarjeta"><div class="etiqueta">Lugares reservados</div><div class="numero">${reservados}</div><p class="nota">De ${cupo} asientos · ${cupo ? Math.round((reservados / cupo) * 1000) / 10 : 0}%</p></article>
      <article class="tarjeta"><div class="etiqueta">Verificaciones pendientes ${icono("check")}</div><div class="numero">${pendientes().length}</div><p class="nota">${pendientes().filter((v) => v.rol === "Estudiante").length} estudiantes · ${pendientes().filter((v) => v.rol === "Operador").length} operadores</p></article>
      <article class="tarjeta"><div class="etiqueta">Incidencias activas ${icono("alerta")}</div><div class="numero">${activas.length}</div><p class="nota">${abiertos} abiertos · ${enRevision} en revisión</p></article>
    </section>
    <div class="rejilla">
      <section>
        <div class="bloque-titulo"><h2>Salidas de hoy</h2><span>${DATOS.fechaCorte}</span></div>
        <div class="tarjeta tabla-caja">
          <table>
            <thead><tr><th>Salida / ruta</th><th>Operador</th><th>Reservas</th><th>Estado</th></tr></thead>
            <tbody>${hoy.map((item) => `<tr class="fila" data-accion="ir" data-href="#/salidas"><td>${esc(item.hora)} · ${esc(item.ruta)}</td><td>${esc(item.operador)}</td><td>${item.reservados} / ${item.capacidad}</td><td>${punto(item.estado)}</td></tr>`).join("") || `<tr><td colspan="4">No hay salidas programadas hoy.</td></tr>`}</tbody>
          </table>
        </div>
        <p class="pie-tabla"><span>${hoy.length} registros · Página 1 de 1</span></p>
      </section>
      <aside class="lateral">
        <section class="tarjeta">
          <h2>Requiere tu atención</h2>
          <p class="nota">${pendientes().length} pendientes</p>
          ${pendientes().slice(0, 2).map((item) => `<div class="item-atencion"><strong>Revisión de documentos</strong><span>${esc(item.nombre)} · ${esc(item.rol)}</span></div>`).join("")}
          <a class="boton-linea boton-ancho" href="#/verificaciones">Ver solicitudes</a>
        </section>
        <section class="tarjeta">
          <h2>Incidencias recientes</h2>
          ${activas.slice(0, 2).map((item) => `<div class="item-atencion"><strong>${esc(item.id)} · ${esc(item.categoria)}</strong><span>${esc(item.salida)} · ${esc(item.autor)} · ${esc(item.estado)}</span></div>`).join("")}
          <a class="boton-linea boton-ancho" href="#/incidencias">Ver incidencias</a>
        </section>
      </aside>
    </div>
    <p class="nota" style="margin-top:18px">Verificaciones, catálogo, incidencias y usuarios se leen desde Firebase.</p>`;
  return shell("Transporte Exclusivo Estudiantil / Dashboard", "/", cuerpo);
}

function paginaVerificaciones() {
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

function bloqueCredencial(item) {
  const c = estado.credencial;
  if (c.uid !== item.uid || c.estado === "cargando" || !c.estado) return `<p class="nota">Cargando credencial…</p>`;
  if (c.estado === "error") return `<p class="error">No se pudo cargar la credencial. Revisa tu conexión y los permisos.</p>`;
  if (!c.urls.length) return `<p class="nota">El solicitante no ha subido su credencial.</p>`;
  return c.urls.map(urlSegura).filter(Boolean).map((url) => `<a href="${esc(url)}" target="_blank" rel="noopener"><img class="credencial" src="${esc(url)}" alt="Credencial de ${esc(item.nombre)}"></a>`).join("");
}

const DOCUMENTOS = [
  ["licencia", "Licencia de conducir", true],
  ["ine", "INE", true],
  ["selfie", "Foto de frente", true],
  ["psicometrico", "Examen psicométrico", true],
  ["medico", "Examen médico", false],
  ["antecedentes", "Antecedentes no penales", false],
  ["domicilio", "Comprobante de domicilio", false],
];
const ESTADO_DOC = { enRevision: "En revisión", aprobado: "Aprobado", rechazado: "Rechazado" };

function expedienteCompleto() {
  const aprobados = new Set(estado.expediente.docs.filter((d) => d.estado === "aprobado").map((d) => d.tipo));
  return DOCUMENTOS.filter(([, , obligatorio]) => obligatorio).every(([tipo]) => aprobados.has(tipo));
}

function bloqueExpediente(item) {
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

function paginaDetalleVerificacion(id) {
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

function listaParadas(ruta) {
  return `<div class="paradas-orden">${ruta.paradas.map((parada, i) => `<div><strong>${String(i + 1).padStart(2, "0")}</strong><p>${esc(parada.nombre)}</p><p class="nota">${esc(parada.lat)}, ${esc(parada.lng)}</p></div>`).join("")}</div>`;
}

function paginaRutas() {
  const f = estado.filtros.rutas;
  const lista = estado.rutas.filter((ruta) => ruta.nombre.toLowerCase().includes(f.texto.toLowerCase()));
  const seleccion = estado.rutas.find((ruta) => ruta.id === f.seleccion) || lista[0];
  const salidasHoy = (id) => salidasDeHoy().filter((salida) => salida.rutaId === id).length;
  const cuerpo = `
    ${encabezado("Rutas y paradas", "Catálogo que ven los estudiantes al reservar.", `<a class="boton" href="#/rutas/nueva">+ Crear ruta</a>`)}
    <div class="rejilla">
      <section>
        <label class="buscar tarjeta" style="margin-bottom:12px">Buscar ruta <input id="busca-ruta" data-filtro="rutas" placeholder="Nombre" value="${esc(f.texto)}"></label>
        ${estado.catalogoCargando ? "<p class='nota'>Cargando rutas…</p>" : ""}
        ${lista.map((ruta) => `<article class="tarjeta ${seleccion && seleccion.id === ruta.id ? "activa" : ""}" style="margin-bottom:12px">
          <div class="bloque-titulo"><strong>${esc(ruta.estado)}</strong></div>
          <h2>${esc(ruta.nombre)}</h2>
          <p class="nota">${ruta.paradas.length} paradas · Salidas de hoy: ${salidasHoy(ruta.id)}</p>
          <button class="boton-linea" data-accion="ver-ruta" data-id="${esc(ruta.id)}">Ver paradas</button>
          <a class="boton-linea" href="#/rutas/${esc(ruta.id)}">Editar ruta</a>
        </article>`).join("") || (estado.catalogoCargando ? "" : "<p>No hay rutas. Crea la primera.</p>")}
        <p class="nota">${estado.rutas.filter((r) => r.estado === "Activa").length} rutas activas · ${estado.rutas.filter((r) => r.estado !== "Activa").length} inactivas</p>
      </section>
      <section>
        ${seleccion ? `<div class="bloque-titulo"><h2>${esc(seleccion.nombre)}</h2></div>
        <p class="nota">${esc(seleccion.descripcion)}</p>
        <div class="tarjeta" style="margin-top:12px"><h2>Paradas en orden</h2>${listaParadas(seleccion)}</div>` : ""}
      </section>
    </div>`;
  return shell("Transporte Exclusivo Estudiantil / Rutas y paradas", "/rutas", cuerpo);
}

function borradorDesde(id) {
  if (estado.borradorRuta && estado.borradorRuta.id === id) return estado.borradorRuta;
  if (id === "nueva") {
    estado.borradorRuta = { id: "nueva", nombre: "", activa: true, descripcion: "", paradas: [{ nombre: "", lat: "", lng: "" }, { nombre: "", lat: "", lng: "" }], eliminadas: [], error: "" };
  } else {
    const ruta = estado.rutas.find((item) => item.id === id);
    estado.borradorRuta = ruta
      ? { id: ruta.id, nombre: ruta.nombre, activa: ruta.estado === "Activa", descripcion: ruta.descripcion, paradas: ruta.paradas.map((p) => ({ id: p.id, nombre: p.nombre, lat: String(p.lat), lng: String(p.lng) })), eliminadas: [], error: "" }
      : null;
  }
  return estado.borradorRuta;
}

function paginaEditarRuta(id) {
  const borrador = borradorDesde(id);
  if (!borrador) return shell("Rutas y paradas", "/rutas", estado.catalogoCargando ? "<p>Cargando ruta…</p>" : "<p>No está esa ruta.</p>");
  const titulo = id === "nueva" ? "Crear ruta" : `Editar ruta ${esc(borrador.nombre)}`;
  const cuerpo = `
    <p class="sub"><a href="#/rutas">Rutas y paradas</a> / Configura el trayecto y sus puntos de abordaje.</p>
    ${encabezado(titulo, "")}
    <div class="rejilla">
      <div>
        <section class="tarjeta">
          <h2>Información de la ruta</h2>
          <div class="fila-form">
            <div class="grupo-campo"><label>Nombre de ruta *</label><input id="ruta-nombre" value="${esc(borrador.nombre)}"></div>
            <div class="grupo-campo"><label>Estado *</label><select id="ruta-estado"><option value="activa" ${borrador.activa ? "selected" : ""}>Activa</option><option value="inactiva" ${borrador.activa ? "" : "selected"}>Inactiva</option></select></div>
          </div>
          <div class="grupo-campo"><label>Descripción</label><textarea id="ruta-desc">${esc(borrador.descripcion)}</textarea></div>
        </section>
        <section class="tarjeta" style="margin-top:12px">
          <div class="bloque-titulo"><h2>Paradas ordenadas</h2><span>${borrador.paradas.length} paradas</span></div>
          <p class="nota">Nombre, latitud y longitud de cada parada, en el orden del recorrido.</p>
          ${borrador.paradas.map((parada, i) => `<div class="parada"><span class="indice">${i + 1}</span><input class="campo" data-parada="${i}" value="${esc(parada.nombre)}" placeholder="Nombre" aria-label="Nombre de la parada ${i + 1}"><input class="campo" data-lat="${i}" value="${esc(parada.lat)}" placeholder="Latitud" inputmode="decimal" aria-label="Latitud de la parada ${i + 1}"><input class="campo" data-lng="${i}" value="${esc(parada.lng)}" placeholder="Longitud" inputmode="decimal" aria-label="Longitud de la parada ${i + 1}"><button class="icono-btn" data-accion="mover-parada" data-indice="${i}" data-dir="-1" aria-label="Subir parada">↑</button><button class="icono-btn" data-accion="mover-parada" data-indice="${i}" data-dir="1" aria-label="Bajar parada">↓</button><button class="icono-btn" data-accion="quitar-parada" data-indice="${i}" aria-label="Quitar parada">🗑</button></div>`).join("")}
          <button class="boton-linea boton-ancho" data-accion="agregar-parada">Agregar parada</button>
        </section>
      </div>
      <aside class="lateral">
        <section class="tarjeta"><h2>Resumen</h2><p><strong>${esc(borrador.nombre || "Sin nombre")}</strong></p><p class="nota">${borrador.paradas.length} paradas · ${borrador.activa ? "Activa" : "Inactiva"}</p></section>
        <div class="aviso ambar"><strong>Revisa antes de guardar.</strong><br>Se requieren al menos 2 paradas distintas, sin nombres vacíos ni duplicados, con coordenadas válidas.</div>
        ${borrador.error ? `<p class="error" role="alert">${esc(borrador.error)}</p>` : ""}
        <p class="nota">Los cambios se aplicarán a futuras salidas. Las paradas quitadas se desactivan para no romper reservas existentes.</p>
        <button class="boton boton-ancho" data-accion="guardar-ruta" ${estado.procesando ? "disabled" : ""}>Guardar cambios</button>
        <a class="boton-linea boton-ancho" href="#/rutas" data-accion="descartar-ruta">Descartar cambios</a>
      </aside>
    </div>`;
  return shell("Transporte Exclusivo Estudiantil / Rutas y paradas", "/rutas", cuerpo);
}

function leerBorradorRuta() {
  const borrador = estado.borradorRuta;
  if (!borrador) return;
  const nombre = document.getElementById("ruta-nombre");
  const estadoRuta = document.getElementById("ruta-estado");
  const desc = document.getElementById("ruta-desc");
  if (!nombre) return;
  borrador.nombre = nombre.value.trim();
  if (estadoRuta) borrador.activa = estadoRuta.value === "activa";
  if (desc) borrador.descripcion = desc.value.trim();
  for (const [atributo, campo] of [["parada", "nombre"], ["lat", "lat"], ["lng", "lng"]]) {
    document.querySelectorAll(`[data-${atributo}]`).forEach((input) => {
      const parada = borrador.paradas[Number(input.dataset[atributo])];
      if (parada) parada[campo] = input.value.trim();
    });
  }
}

function errorDeRuta(b) {
  const nombres = b.paradas.map((p) => p.nombre.toLowerCase());
  if (!b.nombre) return "Escribe el nombre de la ruta.";
  if (nombres.some((nombre) => !nombre)) return "Ninguna parada puede tener el nombre vacío.";
  if (new Set(nombres).size !== nombres.length) return "No se permiten paradas con el mismo nombre.";
  if (b.paradas.length < 2) return "Se requieren al menos 2 paradas.";
  const malas = b.paradas.some((p) => {
    const lat = Number(p.lat);
    const lng = Number(p.lng);
    return p.lat === "" || p.lng === "" || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180;
  });
  return malas ? "Cada parada necesita latitud (−90 a 90) y longitud (−180 a 180) válidas." : "";
}

function paginaSalidas() {
  const f = estado.filtros.salidas;
  const estados = ["Programada", "En curso", "Finalizada", "Cancelada"];
  const delDia = estado.salidas.filter((s) => s.fecha === f.fecha);
  const conteos = { todas: delDia.length, ...Object.fromEntries(estados.map((e) => [e, delDia.filter((s) => s.estado === e).length])) };
  const lista = delDia.filter((salida) => {
    const tab = f.tab === "todas" || salida.estado === f.tab;
    const ruta = f.ruta === "todas" || salida.rutaId === f.ruta;
    const texto = `${salida.ruta} ${salida.operador}`.toLowerCase().includes(f.texto.toLowerCase());
    return tab && ruta && texto;
  });
  const seleccion = estado.salidas.find((s) => s.id === f.seleccion);
  const etiquetas = { todas: "Todas", Programada: "Programadas", "En curso": "En curso", Finalizada: "Finalizadas", Cancelada: "Canceladas" };
  const tabs = ["todas", ...estados].map((tab) => `<button class="chip ${f.tab === tab ? "activa" : ""}" data-accion="tab-salida" data-tab="${tab}">${etiquetas[tab]} · ${conteos[tab]}</button>`).join("");
  const cuerpoTabla = estado.catalogoCargando
    ? `<p class="nota">Cargando salidas…</p><table><tbody>${Array.from({ length: 6 }, () => `<tr class="fila-esqueleto"><td colspan="5"><div class="esqueleto"></div></td></tr>`).join("")}</tbody></table>`
    : `<table><thead><tr><th>Horario</th><th>Ruta</th><th>Operador</th><th>Reservas</th><th>Estado</th></tr></thead>
      <tbody>${lista.map((salida) => `<tr class="fila ${f.seleccion === salida.id ? "sel" : ""}" data-accion="sel-salida" data-id="${esc(salida.id)}"><td>${esc(salida.hora)}</td><td>${esc(salida.ruta)}</td><td>${esc(salida.operador)}</td><td>${salida.reservados} / ${salida.capacidad}</td><td>${punto(salida.estado)}</td></tr>`).join("") || `<tr><td colspan="5">No hay salidas con esos filtros.</td></tr>`}</tbody></table>`;
  const detalle = !estado.catalogoCargando && seleccion ? `<section class="tarjeta"><div class="bloque-titulo"><h2>${esc(seleccion.ruta)} · ${esc(seleccion.hora)}</h2><span>${punto(seleccion.estado)}</span></div>
      <p class="nota">${seleccion.reservados} lugares reservados de ${seleccion.capacidad}; ${seleccion.capacidad - seleccion.reservados} disponibles. Operador: ${esc(seleccion.operador)}.</p>
      ${seleccion.estado === "Programada" ? `<a class="boton-linea" href="#/salidas/editar/${esc(seleccion.id)}">Editar salida</a> <button class="boton-rojo" data-accion="cancelar-salida" data-id="${esc(seleccion.id)}" ${estado.procesando ? "disabled" : ""}>Cancelar salida</button>` : ""}</section>` : "";
  const cuerpo = `
    ${encabezado("Salidas", "Programa horarios, cupo y operador de cada salida.", `<a class="boton" href="#/salidas/nueva">+ Crear salida</a>`)}
    <div class="pastillas">${tabs}</div>
    <div class="herramientas">
      <label class="buscar">Buscar <input id="busca-salida" data-filtro="salidas" placeholder="Ruta u operador" value="${esc(f.texto)}"></label>
      <input class="campo" type="date" id="filtro-fecha" data-filtro="sal-fecha" value="${esc(f.fecha)}" aria-label="Fecha">
      <select class="campo" data-filtro="sal-ruta"><option value="todas">Todas las rutas</option>${estado.rutas.map((ruta) => `<option value="${esc(ruta.id)}" ${f.ruta === ruta.id ? "selected" : ""}>${esc(ruta.nombre)}</option>`).join("")}</select>
    </div>
    <div class="tarjeta tabla-caja">${cuerpoTabla}</div>
    <p class="pie-tabla"><span>${estado.catalogoCargando ? "Consultando…" : `${lista.length} registros`}</span></p>
    ${detalle}`;
  return shell("Transporte Exclusivo Estudiantil / Salidas", "/salidas", cuerpo);
}

function borradorSalida(id) {
  const clave = id || "nueva";
  if (estado.borradorSalida && estado.borradorSalida.clave === clave) return estado.borradorSalida;
  if (!id) {
    estado.borradorSalida = { clave, id: "", rutaId: "", fecha: hoyISO(), hora: "07:00", operadorId: "", capacidad: "16", unidadId: "" };
    return estado.borradorSalida;
  }
  const s = estado.salidas.find((item) => item.id === id);
  estado.borradorSalida = s
    ? { clave, id, rutaId: s.rutaId, fecha: s.fecha, hora: s.hora, operadorId: s.operadorId, capacidad: String(s.capacidad), reservados: s.reservados, estado: s.estado, unidadId: s.unidadId || "" }
    : null;
  return estado.borradorSalida;
}

function errorDeSalida(b) {
  const capacidad = Number(b.capacidad);
  if (!estado.rutas.some((r) => r.id === b.rutaId)) return "Elige una ruta.";
  if (!b.fecha || !b.hora) return "Indica fecha y hora de salida.";
  if (!estado.operadores.some((o) => o.uid === b.operadorId && o.aprobada)) return "Elige un operador con cuenta aprobada.";
  if (!Number.isInteger(capacidad) || capacidad < 1) return "El cupo debe ser un número entero de 1 o más.";
  if (b.reservados > capacidad) return `Ya hay ${b.reservados} lugares reservados; el cupo no puede ser menor.`;
  const unidad = estado.unidades.find((u) => u.id === b.unidadId);
  if (b.unidadId && (!unidad || !unidad.asignable)) return "Esa unidad no se puede asignar (taller, baja o documentos vencidos).";
  if (unidad && capacidad > Number(unidad.capacidad)) return `La unidad tiene ${unidad.capacidad} asientos; el cupo no puede ser mayor.`;
  return "";
}

function paginaCrearSalida(id) {
  const b = borradorSalida(id);
  if (!b) return shell("Salidas", "/salidas", estado.catalogoCargando ? "<p>Cargando salida…</p>" : "<p>No está esa salida.</p>");
  if (id && b.estado !== "Programada") return shell("Salidas", "/salidas", `<p>Solo se editan salidas programadas.</p><a class="boton-linea" href="#/salidas">Volver</a>`);
  const error = errorDeSalida(b);
  const ruta = estado.rutas.find((item) => item.id === b.rutaId);
  const operador = estado.operadores.find((o) => o.uid === b.operadorId);
  const cuerpo = `
    <p class="sub"><a href="#/salidas">Salidas</a> / ${id ? "Edita una salida programada." : "Programa una nueva salida."}</p>
    ${encabezado(id ? "Editar salida" : "Crear salida", "")}
    <div class="rejilla">
      <div>
        <section class="tarjeta">
          <h2>Trayecto y horario</h2>
          <div class="grupo-campo"><label>Ruta *</label><select id="sal-ruta"><option value="">Elige una ruta</option>${estado.rutas.filter((r) => r.estado === "Activa" || r.id === b.rutaId).map((item) => `<option value="${esc(item.id)}" ${item.id === b.rutaId ? "selected" : ""}>${esc(item.nombre)}</option>`).join("")}</select></div>
          <div class="fila-form">
            <div class="grupo-campo"><label>Fecha *</label><input id="sal-fecha" type="date" value="${esc(b.fecha)}"></div>
            <div class="grupo-campo"><label>Hora de salida *</label><input id="sal-hora" type="time" value="${esc(b.hora)}"></div>
          </div>
        </section>
        <section class="tarjeta" style="margin-top:12px">
          <h2>Asignación operativa</h2>
          <div class="grupo-campo"><label>Operador aprobado *</label><select id="sal-operador"><option value="">Elige un operador</option>${estado.operadores.filter((o) => o.aprobada).map((o) => `<option value="${esc(o.uid)}" ${o.uid === b.operadorId ? "selected" : ""}>${esc(o.nombre)}</option>`).join("")}</select></div>
          <div class="grupo-campo"><label>Unidad</label><select id="sal-unidad"><option value="">Sin unidad</option>${estado.unidades.filter((u) => u.asignable || u.id === b.unidadId).map((u) => `<option value="${esc(u.id)}" ${u.id === b.unidadId ? "selected" : ""}>${esc(nombreUnidad(u))} · ${esc(u.capacidad)} asientos</option>`).join("")}</select></div>
          <div class="grupo-campo"><label>Cupo (asientos) *</label><input id="sal-capacidad" class="${error.startsWith("El cupo") || error.startsWith("Ya hay") ? "campo-error" : ""}" inputmode="numeric" value="${esc(b.capacidad)}"></div>
          <p class="nota">Las cuentas pendientes o rechazadas no pueden iniciar recorridos.</p>
        </section>
      </div>
      <aside class="lateral">
        <section class="tarjeta">
          <h2>Resumen de la salida</h2>
          <p><strong>${ruta ? esc(ruta.nombre) : "Sin ruta"}</strong></p>
          <p class="nota">${esc(b.fecha)} · ${esc(b.hora)}</p>
          <p class="nota">Cupo · ${esc(b.capacidad)}</p>
          <p class="nota">Operador · ${operador ? esc(operador.nombre) : "Sin asignar"}</p>
        </section>
        ${error ? `<div class="aviso rojo"><strong>No se puede guardar.</strong><br>${esc(error)}</div>` : ""}
        <button class="boton boton-ancho ${error || estado.procesando ? "apagado" : ""}" data-accion="publicar-salida" ${error || estado.procesando ? "disabled" : ""}>${id ? "Guardar cambios" : "Publicar salida"}</button>
        <a class="boton-linea boton-ancho" href="#/salidas">Cancelar</a>
      </aside>
    </div>`;
  return shell("Transporte Exclusivo Estudiantil / Salidas", "/salidas", cuerpo);
}

function leerBorradorSalida() {
  const b = estado.borradorSalida;
  if (!b || !document.getElementById("sal-ruta")) return;
  const leer = (id) => document.getElementById(id)?.value ?? "";
  b.rutaId = leer("sal-ruta");
  b.fecha = leer("sal-fecha");
  b.hora = leer("sal-hora");
  b.operadorId = leer("sal-operador");
  const unidadAntes = b.unidadId;
  b.unidadId = leer("sal-unidad");
  b.capacidad = leer("sal-capacidad").trim();
  const unidad = estado.unidades.find((u) => u.id === b.unidadId);
  if (unidad && b.unidadId !== unidadAntes) b.capacidad = String(unidad.capacidad);
}

function paginaIncidencias() {
  if (estado.incidenciasCargando) {
    return shell("Transporte Exclusivo Estudiantil / Incidencias", "/incidencias", "<p class='nota'>Cargando incidencias…</p>");
  }
  const f = estado.filtros.incidencias;
  const abiertos = estado.incidencias.filter((i) => i.estado === "Abierto");
  const revision = estado.incidencias.filter((i) => i.estado === "En revisión");
  const cerrados = estado.incidencias.filter((i) => i.estado === "Cerrado");
  const lista = estado.incidencias.filter((item) => {
    const texto = `${item.id} ${item.categoria} ${item.ruta}`.toLowerCase().includes(f.texto.toLowerCase());
    const est = f.estado === "todos" || item.estado === f.estado;
    const tipo = f.tipo === "todos" || item.categoria === f.tipo;
    return texto && est && tipo;
  });
  const tipos = [...new Set(estado.incidencias.map((i) => i.categoria))];
  const cuerpo = `
    ${encabezado("Incidencias", "Centraliza reportes y actualiza su estado en Firestore.")}
    <section class="metricas" style="grid-template-columns:repeat(3,1fr)">
      <article class="tarjeta"><div class="etiqueta">Abiertos</div><div class="numero">${abiertos.length}</div><p class="nota">${abiertos.map((i) => i.id).join(" · ") || "—"}</p></article>
      <article class="tarjeta"><div class="etiqueta">En revisión</div><div class="numero">${revision.length}</div><p class="nota">${revision.map((i) => `${i.id} · ${i.categoria}`).join(" · ") || "—"}</p></article>
      <article class="tarjeta"><div class="etiqueta">Cerrados este mes</div><div class="numero">${cerrados.length}</div><p class="nota">${cerrados.map((i) => i.id).join(" · ") || "—"}</p></article>
    </section>
    <div class="herramientas">
      <label class="buscar">Buscar <input id="busca-inc" data-filtro="incidencias" placeholder="Folio, categoría o ruta" value="${esc(f.texto)}"></label>
      <select class="campo" data-filtro="inc-estado"><option value="todos">Todos los estados</option><option ${f.estado === "Abierto" ? "selected" : ""}>Abierto</option><option ${f.estado === "En revisión" ? "selected" : ""}>En revisión</option><option ${f.estado === "Cerrado" ? "selected" : ""}>Cerrado</option></select>
      <select class="campo" data-filtro="inc-tipo"><option value="todos">Todos los tipos</option>${tipos.map((tipo) => `<option ${f.tipo === tipo ? "selected" : ""}>${esc(tipo)}</option>`).join("")}</select>
    </div>
    <div class="tarjeta tabla-caja"><table>
      <thead><tr><th>Folio / fecha</th><th>Categoría</th><th>Ruta / unidad</th><th>Autor</th><th>Salida</th><th>Estado</th></tr></thead>
      <tbody>${lista.map((item) => `<tr class="fila" data-accion="ir" data-href="#/incidencias/${item.id}"><td>${esc(item.id)} · ${esc(item.fecha)}</td><td>${esc(item.categoria)}</td><td>${esc(item.ruta)} / ${esc(item.unidad)}</td><td>${esc(item.autor)}</td><td>${esc(item.salida)}</td><td>${punto(item.estado)}</td></tr>`).join("") || `<tr><td colspan="6">Ningún reporte coincide.</td></tr>`}</tbody>
    </table></div>
    <p class="pie-tabla"><span>${lista.length} registros · Página 1 de 1</span></p>
    <div class="aviso">Acceso por rol: cada autor consulta sus propios reportes; administración puede revisar todos. No es un canal de emergencias.</div>`;
  return shell("Transporte Exclusivo Estudiantil / Incidencias", "/incidencias", cuerpo);
}

function paginaDetalleIncidencia(id) {
  const item = estado.incidencias.find((i) => i.id === id);
  if (!item) return shell("Incidencias", "/incidencias", `<p>No está el folio ${esc(id)}.</p>`);
  const cerrado = item.estado === "Cerrado";
  const cuerpo = `
    <p class="sub"><a href="#/incidencias">Incidencias</a> / ${esc(item.fechaLarga)} · Reportó: ${esc(item.autorLargo)}.</p>
    ${encabezado(`${esc(item.id)} · ${esc(item.categoria)}`, "")}
    <div class="dos">
      <div>
        <section class="tarjeta">
          <span class="chip activa">${esc(item.estado)}</span> <span class="chip">${esc(item.categoria)}</span>
          <h2>Descripción del reporte</h2>
          <p>${esc(item.descripcion)}</p>
          <p class="nota">Ruta · ${esc(item.ruta)} &nbsp; Salida · ${esc(item.salida)}</p>
          <p class="nota">Fecha · ${esc(item.fechaLarga)}</p>
          ${urlSegura(item.fotoUrl) ? `<p><a href="${esc(urlSegura(item.fotoUrl))}" target="_blank" rel="noopener">Ver evidencia</a></p>` : "<p class='nota'>Sin archivos adjuntos.</p>"}
        </section>
      </div>
      <aside class="lateral">
        <section class="tarjeta">
          <h2>Gestionar incidencia</h2>
          <div class="grupo-campo"><label>Tipo</label><input value="${esc(item.categoria)}" readonly></div>
          <div class="grupo-campo"><label>Estado</label><select id="inc-estado" ${cerrado ? "disabled" : ""}><option ${item.estado === "Abierto" ? "selected" : ""}>Abierto</option><option ${item.estado === "En revisión" ? "selected" : ""}>En revisión</option><option ${item.estado === "Cerrado" ? "selected" : ""}>Cerrado</option></select></div>
          <button class="boton boton-ancho" data-accion="guardar-estado-reporte" data-id="${esc(item.id)}" ${cerrado ? "disabled" : ""}>Actualizar estado</button>
          <button class="boton-linea boton-ancho" style="margin-top:8px" data-accion="cerrar-reporte" data-id="${esc(item.id)}" ${cerrado ? "disabled" : ""}>Cerrar reporte</button>
        </section>
      </aside>
    </div>`;
  return shell("Transporte Exclusivo Estudiantil / Incidencias", "/incidencias", cuerpo);
}

function paginaUsuarios() {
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

function paginaDetalleUsuario(id) {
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

function paginaPerfil() {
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

const ACCIONES_AUDITORIA = {
  cambiar_rol: "Cambio de rol",
  cambiar_verificacion: "Verificación de cuenta",
  cancelar_salida: "Salida cancelada",
  editar_tarifas: "Tarifas editadas",
};

function nombreAccion(a) {
  if (ACCIONES_AUDITORIA[a]) return ACCIONES_AUDITORIA[a];
  const [verbo, ...resto] = String(a).split("_");
  const v = { crear: "Alta", editar: "Edición", eliminar: "Baja" }[verbo] || verbo;
  return `${v} de ${resto.join(" ")}`;
}

function paginaAuditoria() {
  const au = estado.auditoria;
  if (au.cargando) return shell("Transporte Exclusivo Estudiantil / Auditoría", "/auditoria", "<p class='nota'>Cargando bitácora…</p>");
  const nombres = Object.fromEntries(estado.usuarios.map((u) => [u.uid ?? u.id, u.nombre]));
  const quien = (uid) => (uid ? nombres[uid] || uid : "Sistema");
  const texto = au.texto.trim().toLowerCase();
  const acciones = [...new Set(au.eventos.map((e) => e.accion))].sort();
  const lista = au.eventos.filter((e) => {
    const coincide = !texto || `${e.busqueda || ""} ${quien(e.usuarioId)}`.toLowerCase().includes(texto);
    return coincide && (au.accion === "todas" || e.accion === au.accion);
  });
  const fecha = (d) => (d ? d.toLocaleString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
  const json = (o) => (o ? esc(JSON.stringify(o, null, 2)) : "—");
  const cuerpo = `
    ${encabezado("Bitácora de auditoría", "Cambios de roles, verificaciones, rutas, salidas, tarifas y unidades, con quién los hizo. No se puede editar ni borrar.")}
    <div class="herramientas">
      <label class="buscar">Buscar <input id="busca-aud" data-filtro="aud-texto" placeholder="Usuario, acción o documento" value="${esc(au.texto)}"></label>
      <select class="campo" data-filtro="aud-accion"><option value="todas">Todas las acciones</option>${acciones.map((a) => `<option value="${esc(a)}" ${au.accion === a ? "selected" : ""}>${esc(nombreAccion(a))}</option>`).join("")}</select>
      <select class="campo" data-filtro="aud-dias">${[1, 7, 30, 90].map((d) => `<option value="${d}" ${au.dias === d ? "selected" : ""}>Últimos ${d} ${d === 1 ? "día" : "días"}</option>`).join("")}</select>
    </div>
    <div class="tarjeta tabla-caja"><table>
      <thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Documento</th></tr></thead>
      <tbody>${lista.map((e) => `<tr class="fila" data-accion="aud-abrir" data-id="${esc(e.id)}"><td>${esc(fecha(e.fecha))}</td><td>${esc(quien(e.usuarioId))}</td><td>${esc(nombreAccion(e.accion))}</td><td>${esc(e.entidad)} · ${esc(e.entidadId)}</td></tr>${au.abierto === e.id ? `<tr><td colspan="4"><div class="dos"><div><strong>Antes</strong><pre>${json(e.datosPrevios)}</pre></div><div><strong>Después</strong><pre>${json(e.datosNuevos)}</pre></div></div></td></tr>` : ""}`).join("") || `<tr><td colspan="4">No hay cambios registrados en este periodo.</td></tr>`}</tbody>
    </table></div>
    <p class="pie-tabla"><span>${lista.length} registros</span></p>`;
  return shell("Transporte Exclusivo Estudiantil / Auditoría", "/auditoria", cuerpo);
}

async function cargarAuditoria() {
  const au = estado.auditoria;
  au.cargando = true;
  try {
    au.eventos = await FB.listarAuditoria(au.dias);
  } catch {
    estado.aviso = "No se pudo cargar la bitácora.";
    au.eventos = [];
  }
  au.cargando = false;
}

const DOCS_UNIDAD = { tarjetaCirculacion: "Tarjeta de circulación", refrendo: "Refrendo", seguro: "Seguro", verificacion: "Verificación vehicular", permiso: "Permiso de transporte" };
const ESTADOS_UNIDAD = { activa: "Activa", enTaller: "En taller", baja: "Baja" };

function nombreUnidad(u) {
  return `${u.numeroEconomico || "—"} · ${u.placas || ""}`.trim();
}

function paginaUnidades() {
  const un = estado.unidad;
  const sel = estado.unidades.find((u) => u.id === un.seleccion);
  const b = un.borrador;
  const fecha = (d) => (d ? d.toLocaleDateString("es-MX") : "—");
  const formulario = b ? `
    <section class="tarjeta"><h2>${b.id ? "Editar unidad" : "Nueva unidad"}</h2>
      <form id="form-unidad" class="grupo-campo">
        ${[["uni-num", "Número económico", b.numeroEconomico], ["uni-placas", "Placas", b.placas], ["uni-marca", "Marca", b.marca], ["uni-modelo", "Modelo", b.modelo], ["uni-anio", "Año", b.anio], ["uni-cap", "Capacidad (asientos)", b.capacidad]].map(([id, et, v]) => `<label for="${id}" style="margin-top:8px">${et}</label><input id="${id}" value="${esc(v ?? "")}" required>`).join("")}
        <label for="uni-estado" style="margin-top:8px">Estado</label><select id="uni-estado">${Object.entries(ESTADOS_UNIDAD).map(([k, v]) => `<option value="${k}" ${b.estado === k ? "selected" : ""}>${v}</option>`).join("")}</select>
        <button class="boton" type="submit" style="margin-top:12px" ${estado.procesando ? "disabled" : ""}>Guardar unidad</button>
      </form></section>` : "";
  const d = un.detalle;
  const detalle = !sel ? "" : `
    <section class="tarjeta"><h2>${esc(nombreUnidad(sel))}</h2>
      <p>${esc(sel.marca || "")} ${esc(sel.modelo || "")} ${esc(sel.anio || "")} · ${esc(sel.capacidad)} asientos · ${punto(ESTADOS_UNIDAD[sel.estado] || sel.estado)}</p>
      <p>${sel.asignable ? "Se puede asignar a salidas." : "<span class='error'>No se puede asignar: está en taller, de baja o con documentos vencidos.</span>"}</p>
      <button class="boton-linea" data-accion="uni-editar">Editar datos</button>
      <h3>Documentos</h3>
      ${!d ? "<p class='nota'>Cargando…</p>" : `<table><tbody>${Object.entries(DOCS_UNIDAD).map(([tipo, et]) => {
        const doc = d.documentos.find((x) => x.tipo === tipo);
        const vencido = doc?.vence && doc.vence < new Date();
        return `<tr><td>${et}</td><td>${doc ? `${urlSegura(doc.url) ? `<a href="${esc(urlSegura(doc.url))}" target="_blank" rel="noopener">Ver</a> · ` : ""}<span class="${vencido ? "error" : ""}">Vence ${esc(fecha(doc.vence))}</span>` : "<span class='nota'>Sin subir</span>"}</td></tr>`;
      }).join("")}</tbody></table>
      <form id="form-doc-unidad" class="grupo-campo" style="margin-top:8px">
        <label for="doc-tipo">Subir documento</label><select id="doc-tipo">${Object.entries(DOCS_UNIDAD).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>
        <label for="doc-vence" style="margin-top:8px">Vence</label><input id="doc-vence" type="date" required>
        <input id="doc-archivo" type="file" accept="image/*,application/pdf" required style="margin-top:8px">
        <button class="boton" type="submit" style="margin-top:8px" ${estado.procesando ? "disabled" : ""}>Subir</button>
      </form>
      <h3>Mantenimientos</h3>
      <ul>${d.mantenimientos.map((m) => `<li>${esc(fecha(m.fecha))} · ${esc(m.tipo)} · ${esc(m.taller)}${m.kilometraje ? ` · ${esc(m.kilometraje)} km` : ""}${m.costo ? ` · ${dinero(m.costo)}` : ""}${m.evidencias.map(urlSegura).filter(Boolean).map((u, i) => ` · <a href="${esc(u)}" target="_blank" rel="noopener">Evidencia ${i + 1}</a>`).join("")}</li>`).join("") || "<li>Sin mantenimientos.</li>"}</ul>
      <form id="form-mant" class="grupo-campo">
        <label for="mant-fecha">Fecha</label><input id="mant-fecha" type="date" required>
        <label for="mant-taller" style="margin-top:8px">Taller</label><input id="mant-taller" required>
        <label for="mant-tipo" style="margin-top:8px">Servicio</label><input id="mant-tipo" placeholder="Afinación, frenos…" required>
        <label for="mant-km" style="margin-top:8px">Kilometraje</label><input id="mant-km" inputmode="numeric">
        <label for="mant-costo" style="margin-top:8px">Costo (MXN)</label><input id="mant-costo" inputmode="decimal">
        <label for="mant-evid" style="margin-top:8px">Evidencias (fotos o factura)</label><input id="mant-evid" type="file" accept="image/*,application/pdf" multiple>
        <button class="boton" type="submit" style="margin-top:8px" ${estado.procesando ? "disabled" : ""}>Registrar mantenimiento</button>
      </form>`}
    </section>`;
  const cuerpo = `
    ${encabezado("Unidades", "Placas, capacidad, documentos con vencimiento y mantenimientos.", `<button class="boton" data-accion="uni-nueva">+ Nueva unidad</button>`)}
    <div class="dos">
      <section class="tarjeta tabla-caja"><table>
        <thead><tr><th>Unidad</th><th>Capacidad</th><th>Estado</th><th>Documentos</th></tr></thead>
        <tbody>${estado.unidades.map((u) => `<tr class="fila" data-accion="uni-sel" data-id="${esc(u.id)}"><td>${esc(nombreUnidad(u))}</td><td>${esc(u.capacidad)}</td><td>${punto(ESTADOS_UNIDAD[u.estado] || u.estado)}</td><td>${u.vencimientos?.vencidos?.length ? `<span class="error">Vencido: ${u.vencimientos.vencidos.map((t) => DOCS_UNIDAD[t] || t).join(", ")}</span>` : u.vencimientos?.porVencer?.length ? `Vence pronto: ${u.vencimientos.porVencer.map((t) => DOCS_UNIDAD[t] || t).join(", ")}` : "Al día"}</td></tr>`).join("") || `<tr><td colspan="4">Aún no hay unidades.</td></tr>`}</tbody>
      </table></section>
      <aside class="lateral">${formulario}${detalle}</aside>
    </div>
    <p class="nota">Una unidad en taller, de baja o con documentos vencidos no se puede asignar a una salida. Se avisa al administrador 30 días antes de cada vencimiento.</p>`;
  return shell("Transporte Exclusivo Estudiantil / Unidades", "/unidades", cuerpo);
}

async function cargarUnidades() {
  try {
    estado.unidades = await FB.listarUnidades();
  } catch {
    estado.aviso = "No se pudieron cargar las unidades.";
  }
}

function cargarDetalleUnidad(id) {
  estado.unidad.detalle = null;
  FB.detalleUnidad(id)
    .then((d) => { if (estado.unidad.seleccion === id) estado.unidad.detalle = d; })
    .catch(() => { estado.aviso = "No se pudo cargar la unidad."; })
    .finally(pintar);
}

const TIPOS_CASO = { ayuda: "Ayuda", reporteUnidad: "Unidad en mal estado", reporteOperador: "Reporte de operador", unidadDescompuesta: "Unidad descompuesta" };
const ESTADOS_CASO = { abierto: "Abierto", enAtencion: "En atención", cerrado: "Cerrado" };

function paginaSoporte() {
  const so = estado.soporte;
  const lista = so.casos.filter((c) => (so.filtro === "todos" ? true : c.estado !== "cerrado"));
  const sel = so.casos.find((c) => c.id === so.seleccion);
  const fecha = (t) => (t?.toDate ? t.toDate().toLocaleString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
  const chat = !sel
    ? `<p class="nota">Elige un caso para ver la conversación.</p>`
    : `<h2>${esc(sel.asunto)}</h2>
       <p>${esc(TIPOS_CASO[sel.tipo] || sel.tipo)} · ${punto(ESTADOS_CASO[sel.estado] || sel.estado)}${sel.salidaId ? ` · Salida ${esc(sel.salidaId)}` : ""}</p>
       <div style="max-height:360px;overflow:auto;margin:12px 0">${so.mensajes.map((m) => `<div style="margin:6px 0;text-align:${m.autor === sel.creadoPor ? "left" : "right"}"><span style="display:inline-block;padding:8px 10px;border-radius:10px;background:${m.autor === sel.creadoPor ? "#F4F7F6" : "#D6EDE9"}">${esc(m.texto)}</span><br><small class="nota">${esc(fecha(m.creadoEn))}</small></div>`).join("") || "<p class='nota'>Sin mensajes.</p>"}</div>
       <form id="form-respuesta" class="grupo-campo"><label for="respuesta">Responder</label><textarea id="respuesta" maxlength="1000" rows="3"></textarea>
       <button class="boton" type="submit" style="margin-top:8px" ${estado.procesando ? "disabled" : ""}>Enviar</button></form>
       <div class="herramientas" style="margin-top:12px">
         ${["enAtencion", "cerrado"].filter((e) => e !== sel.estado).map((e) => `<button class="boton-linea" data-accion="caso-estado" data-estado="${e}">${e === "cerrado" ? "Cerrar caso" : "Marcar en atención"}</button>`).join("")}
         ${sel.tipo === "unidadDescompuesta" && sel.salidaId ? `<button class="boton-rojo" data-accion="caso-cancelar-salida" data-id="${esc(sel.salidaId)}">Cancelar la salida</button>` : ""}
       </div>
       ${sel.tipo === "unidadDescompuesta" ? `<p class="nota">Asigna otra unidad u operador editando la salida, o cancélala si no hay reemplazo; avisa la nueva hora en este chat.</p>` : ""}`;
  const crear = estado.perfil.esSoporte ? "" : `
    <section class="tarjeta" style="margin-top:16px"><h2>Cuentas de soporte</h2>
      <form id="form-soporte" class="grupo-campo">
        <label for="sop-nombre">Nombre</label><input id="sop-nombre" required>
        <label for="sop-correo" style="margin-top:8px">Correo</label><input id="sop-correo" type="email" required>
        <button class="boton" type="submit" style="margin-top:8px" ${estado.procesando ? "disabled" : ""}>Crear cuenta de soporte</button>
      </form>
      ${urlSegura(so.enlace) ? `<p class="nota">Cuenta creada. Envía este enlace a la persona para que ponga su contraseña:</p><p><a href="${esc(urlSegura(so.enlace))}" target="_blank" rel="noopener">Enlace para la contraseña</a></p>` : ""}
      <p class="nota">Soporte responde casos y puede cancelar salidas; no verifica cuentas ni ve ingresos.</p>
    </section>`;
  const cuerpo = `
    ${encabezado("Soporte", "Casos de estudiantes y operadores con su chat.")}
    <div class="herramientas"><select class="campo" data-filtro="sop-filtro"><option value="abiertos" ${so.filtro === "abiertos" ? "selected" : ""}>Abiertos y en atención</option><option value="todos" ${so.filtro === "todos" ? "selected" : ""}>Todos</option></select></div>
    <div class="dos">
      <section class="tarjeta tabla-caja"><table>
        <thead><tr><th>Caso</th><th>Tipo</th><th>Estado</th></tr></thead>
        <tbody>${lista.map((c) => `<tr class="fila" data-accion="caso-sel" data-id="${esc(c.id)}"><td><strong>${esc(c.asunto)}</strong><br><small class="nota">${esc(c.ultimoMensaje || "")}</small></td><td>${esc(TIPOS_CASO[c.tipo] || c.tipo)}</td><td>${punto(ESTADOS_CASO[c.estado] || c.estado)}</td></tr>`).join("") || `<tr><td colspan="3">No hay casos.</td></tr>`}</tbody>
      </table></section>
      <aside class="lateral"><section class="tarjeta">${chat}</section></aside>
    </div>${crear}`;
  return shell("Transporte Exclusivo Estudiantil / Soporte", "/soporte", cuerpo);
}

async function cargarSoporte() {
  const so = estado.soporte;
  if (so.dejar) return;
  so.dejar = await FB.escucharCasos((casos) => {
    so.casos = casos;
    if (parseRuta().path === "/soporte") repintarSinPerder();
  });
}

function porcentaje(x) {
  return typeof x === "number" ? `${Math.round(x * 1000) / 10}%` : "—";
}

function salidasMonitoreo() {
  const m = estado.monitoreo;
  const ahora = Date.now();
  const nombreRuta = Object.fromEntries(estado.rutas.map((r) => [r.id, r.nombre]));
  const nombreOperador = Object.fromEntries(estado.operadores.map((o) => [o.uid, o.nombre]));
  return m.salidas
    .filter((s) => m.ruta === "todas" || s.rutaId === m.ruta)
    .filter((s) => m.operador === "todos" || s.operadorId === m.operador)
    .map((s) => ({ ...s, mapa: estadoEnMapa(s, ahora), ruta: nombreRuta[s.rutaId] || "Ruta", operador: nombreOperador[s.operadorId] || "—" }))
    .sort((a, b) => (a.fecha?.getTime() ?? 0) - (b.fecha?.getTime() ?? 0));
}

function hora(d) {
  return d ? d.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" }) : "—";
}

function paginaMonitoreo() {
  const m = estado.monitoreo;
  const lista = salidasMonitoreo();
  const cuenta = (k) => lista.filter((s) => s.mapa === k).length;
  const sel = lista.find((s) => s.id === m.seleccion);
  const k = sumarKpis(m.kpis);
  const detalle = !sel
    ? `<p class="nota">Toca una salida en el mapa o en la lista para ver su detalle.</p>`
    : `<h2>${esc(sel.ruta)} · ${esc(hora(sel.fecha))}</h2>
       <p>${punto(ESTADOS_MAPA[sel.mapa].texto)}</p>
       <p>Operador · ${esc(sel.operador)}${sel.unidad ? ` · Unidad ${esc(sel.unidad)}` : ""}</p>
       <p>Ocupación · ${sel.total - sel.disponibles} de ${sel.total} asientos</p>
       <p>Programada ${esc(hora(sel.fecha))} · Inició ${esc(hora(sel.iniciadaEn))} · Terminó ${esc(hora(sel.finalizadaEn))}</p>
       <p>Última ubicación ${esc(hora(sel.ubicacionEn))}${sel.velocidad !== null ? ` · ${Math.round(sel.velocidad)} km/h` : ""}</p>
       ${sel.avisoRetraso ? `<p class="error">${esc(sel.avisoRetraso.texto)}</p>` : ""}
       ${!m.detalle ? `<p class="nota">Cargando pasajeros…</p>` : `
         <h3>Pasajeros</h3>
         <p class="nota">${["abordada", "reservada", "noShow", "pendientePago", "cancelada"].map((e) => `${{ abordada: "Abordaron", reservada: "Por abordar", noShow: "No se presentaron", pendientePago: "Sin pagar", cancelada: "Cancelaron" }[e]} ${m.detalle.pasajeros.filter((p) => p.estado === e).length}`).join(" · ")}</p>
         <ul>${m.detalle.pasajeros.map((p) => `<li>${esc(p.nombre)} · ${esc(p.estado)}</li>`).join("") || "<li>Sin reservas.</li>"}</ul>
         <h3>Alertas</h3>
         <ul>${m.detalle.alertas.map((a) => `<li>${esc(a.tipo)} · ${esc(a.estado)}${a.motivo ? ` · ${esc(a.motivo)}` : ""}</li>`).join("") || "<li>Sin alertas.</li>"}</ul>`}`;
  const cuerpo = `
    ${encabezado("Monitoreo de viajes", "Salidas de hoy en vivo y KPIs de operación.")}
    <div class="herramientas">
      <select class="campo" data-filtro="mon-ruta"><option value="todas">Todas las rutas</option>${estado.rutas.map((r) => `<option value="${esc(r.id)}" ${m.ruta === r.id ? "selected" : ""}>${esc(r.nombre)}</option>`).join("")}</select>
      <select class="campo" data-filtro="mon-operador"><option value="todos">Todos los operadores</option>${estado.operadores.map((o) => `<option value="${esc(o.uid)}" ${m.operador === o.uid ? "selected" : ""}>${esc(o.nombre)}</option>`).join("")}</select>
    </div>
    <section class="metricas" style="grid-template-columns:repeat(4,1fr)">
      ${["enCurso", "programada", "problema", "sinSenal"].map((e) => `<article class="tarjeta"><div class="etiqueta"><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${ESTADOS_MAPA[e].color}"></span> ${ESTADOS_MAPA[e].texto}</div><div class="numero">${cuenta(e)}</div></article>`).join("")}
    </section>
    <div class="dos">
      <section class="tarjeta"><div id="lugar-mapa" style="height:420px"></div></section>
      <aside class="lateral"><section class="tarjeta">${detalle}</section></aside>
    </div>
    <div class="tarjeta tabla-caja" style="margin-top:16px"><table>
      <thead><tr><th>Hora / ruta</th><th>Operador</th><th>Ocupación</th><th>Estado</th></tr></thead>
      <tbody>${lista.map((s) => `<tr class="fila" data-accion="mon-sel" data-id="${esc(s.id)}"><td>${esc(hora(s.fecha))} · ${esc(s.ruta)}</td><td>${esc(s.operador)}</td><td>${s.total - s.disponibles} / ${s.total}</td><td>${punto(ESTADOS_MAPA[s.mapa].texto)}</td></tr>`).join("") || `<tr><td colspan="4">No hay salidas hoy.</td></tr>`}</tbody>
    </table></div>
    <div class="bloque-titulo" style="margin-top:24px"><h2>KPIs</h2>
      <span><select class="campo" data-filtro="mon-dias">${[7, 30, 90].map((d) => `<option value="${d}" ${m.dias === d ? "selected" : ""}>Últimos ${d} días</option>`).join("")}</select>
      <button class="boton-linea" data-accion="mon-recalcular" ${estado.procesando ? "disabled" : ""}>Calcular hoy</button></span></div>
    <section class="metricas" style="grid-template-columns:repeat(4,1fr)">
      <article class="tarjeta"><div class="etiqueta">Puntualidad</div><div class="numero">${porcentaje(k.puntualidad)}</div><p class="nota">Inició a más tardar 5 min después de lo programado</p></article>
      <article class="tarjeta"><div class="etiqueta">Ocupación</div><div class="numero">${porcentaje(k.ocupacion)}</div><p class="nota">${k.abordados} pasajeros abordaron</p></article>
      <article class="tarjeta"><div class="etiqueta">No presentados</div><div class="numero">${porcentaje(k.noShow)}</div><p class="nota">De las reservas pagadas</p></article>
      <article class="tarjeta"><div class="etiqueta">Ingresos</div><div class="numero">${dinero(k.cobrado)}</div><p class="nota">Operadores ${dinero(k.paraOperadores)} · Comisión ${dinero(k.comision)}</p></article>
      <article class="tarjeta"><div class="etiqueta">Salidas</div><div class="numero">${k.salidas}</div><p class="nota">${k.finalizadas} finalizadas · ${k.canceladas} canceladas</p></article>
      <article class="tarjeta" style="grid-column:span 3"><div class="etiqueta">Incidentes por tipo</div><p>${Object.entries(k.incidentes).map(([t, n]) => `${esc(t)} ${n}`).join(" · ") || "Sin incidentes"}</p></article>
    </section>
    <p class="nota">${k.dias ? `${k.dias} días calculados.` : "Aún no hay KPIs calculados: se generan cada noche o con \"Calcular hoy\"."}</p>`;
  return shell("Transporte Exclusivo Estudiantil / Monitoreo", "/monitoreo", cuerpo);
}

/** El mapa vive fuera del HTML que se repinta y se vuelve a colocar. */
async function montarMapa() {
  const lugar = document.getElementById("lugar-mapa");
  if (!lugar) return;
  const m = estado.monitoreo;
  if (!window.L) {
    await new Promise((listo, falla) => {
      const css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      css.integrity = "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=";
      css.crossOrigin = "";
      document.head.appendChild(css);
      const js = document.createElement("script");
      js.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      js.integrity = "sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=";
      js.crossOrigin = "";
      js.onload = listo;
      js.onerror = falla;
      document.head.appendChild(js);
    }).catch(() => { estado.aviso = "No se pudo cargar el mapa."; });
    if (!window.L) return;
  }
  if (!m.nodo) {
    m.nodo = document.createElement("div");
    m.nodo.style.height = "100%";
    lugar.appendChild(m.nodo);
    m.mapa = window.L.map(m.nodo).setView([18.85, -99.2], 12);
    window.L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap" }).addTo(m.mapa);
    m.capa = window.L.layerGroup().addTo(m.mapa);
  } else {
    lugar.appendChild(m.nodo);
  }
  m.mapa.invalidateSize();
  m.capa.clearLayers();
  for (const s of salidasMonitoreo()) {
    if (!s.ubicacion) continue;
    const marca = window.L.circleMarker([s.ubicacion.lat, s.ubicacion.lng], {
      radius: s.id === m.seleccion ? 11 : 8,
      color: ESTADOS_MAPA[s.mapa].color,
      fillOpacity: 0.85,
    });
    marca.bindTooltip(`${s.ruta} · ${ESTADOS_MAPA[s.mapa].texto}`);
    marca.on("click", () => manejar("mon-sel", { id: s.id }));
    marca.addTo(m.capa);
  }
}

async function cargarMonitoreo() {
  const m = estado.monitoreo;
  if (!m.dejar) {
    m.dejar = await FB.escucharSalidasDeHoy((salidas) => {
      m.salidas = salidas;
      if (parseRuta().path === "/monitoreo") pintar();
    });
  }
  try {
    m.kpis = await FB.leerKpis(m.dias);
  } catch {
    m.kpis = [];
  }
}

function dinero(n) {
  return `$${Number(n || 0).toFixed(2)} MXN`;
}

function paginaTarifas() {
  const t = estado.tarifas;
  if (t.cargando) return shell("Transporte Exclusivo Estudiantil / Tarifas", "/tarifas", "<p class='nota'>Cargando tarifas…</p>");
  const r = t.regla || { base: 10, costoKm: 1.5, porcentajeOperador: 0.7 };
  const ejemplo = Math.round(r.base + 10 * r.costoKm);
  const ing = t.ingresos;
  const cuerpo = `
    ${encabezado("Tarifas e ingresos", "Precio = base + km × costo por km, redondeado al peso. Km = distancia en línea recta de la parada a la última parada de la ruta.")}
    ${t.regla ? "" : `<div class="aviso">Aún no hay fórmula guardada: se cobra un precio fijo de $20. Guarda una para activar las tarifas por distancia.</div>`}
    <section class="tarjeta">
      <h2>Fórmula</h2>
      <form id="form-tarifas" class="grupo-campo">
        <label for="tar-base">Tarifa base (MXN)</label><input id="tar-base" type="number" min="0" step="0.5" value="${esc(r.base)}" required>
        <label for="tar-km" style="margin-top:8px">Costo por km (MXN)</label><input id="tar-km" type="number" min="0" step="0.1" value="${esc(r.costoKm)}" required>
        <label for="tar-op" style="margin-top:8px">Parte para el operador (%)</label><input id="tar-op" type="number" min="0" max="100" step="1" value="${esc(Math.round(r.porcentajeOperador * 100))}" required>
        ${t.error ? `<p class="error" role="alert">${esc(t.error)}</p>` : ""}
        <p class="nota" style="margin-top:8px">Ejemplo: una parada a 10 km cuesta ${dinero(ejemplo)}; el operador recibe ${dinero(ejemplo * r.porcentajeOperador)}.</p>
        <button class="boton" type="submit" style="margin-top:16px" ${estado.procesando ? "disabled" : ""}>Guardar fórmula</button>
      </form>
    </section>
    <div class="herramientas" style="margin-top:16px">
      <select class="campo" data-filtro="tar-dias">${[7, 30, 90].map((d) => `<option value="${d}" ${t.dias === d ? "selected" : ""}>Últimos ${d} días</option>`).join("")}</select>
    </div>
    <section class="metricas" style="grid-template-columns:repeat(4,1fr)">
      <article class="tarjeta"><div class="etiqueta">Cobrado</div><div class="numero">${ing ? dinero(ing.cobrado) : "—"}</div><p class="nota">${ing ? `${ing.pagos} pagos aprobados` : "Sin datos"}</p></article>
      <article class="tarjeta"><div class="etiqueta">Para operadores</div><div class="numero">${ing ? dinero(ing.paraOperadores) : "—"}</div></article>
      <article class="tarjeta"><div class="etiqueta">Comisión</div><div class="numero">${ing ? dinero(ing.comision) : "—"}</div></article>
      <article class="tarjeta"><div class="etiqueta">Pagos</div><div class="numero">${ing ? ing.pagos : "—"}</div></article>
    </section>
    <div class="aviso">Los ingresos salen de los pagos aprobados que confirmaron su reserva; los marcados para reembolso no cuentan. La comisión de Mercado Pago no está descontada.</div>`;
  return shell("Transporte Exclusivo Estudiantil / Tarifas", "/tarifas", cuerpo);
}

async function cargarTarifas() {
  const t = estado.tarifas;
  t.cargando = true;
  t.error = "";
  try {
    const [regla, ingresos] = await Promise.all([
      FB.leerTarifas(),
      FB.resumenIngresos(t.dias).catch(() => null),
    ]);
    t.regla = regla;
    t.ingresos = ingresos;
  } catch {
    estado.aviso = "No se pudieron cargar las tarifas.";
  }
  t.cargando = false;
}

function paginaAviso() {
  const cuerpo = `${encabezado("Aviso de privacidad", "Texto de demostración para el panel de administración.")}
    <section class="tarjeta"><p>Los documentos de elegibilidad solo los consulta administración para aprobar o rechazar el acceso. Esta pantalla no guarda archivos ni se conecta a Storage.</p><p>Los nombres, matrículas y pagos que ves son ficticios y editables.</p><a class="boton-linea" href="#/perfil">Volver al perfil</a></section>`;
  return shell("Transporte Exclusivo Estudiantil / Perfil", "/perfil", cuerpo);
}

function paginaAyuda() {
  const cuerpo = `${encabezado("Ayuda y datos de demostración", "Verificaciones conectadas a Firebase; el resto son datos de demostración.")}
    <section class="tarjeta"><p>Puedes recorrer el dashboard, las verificaciones, las rutas, las salidas, las incidencias, los usuarios y el perfil. Aprobar o rechazar una cuenta se guarda en Firebase; guardar una ruta o publicar una salida solo cambia esta sesión del navegador.</p><a class="boton" href="#/">Volver al dashboard</a></section>`;
  return shell("Transporte Exclusivo Estudiantil / Ayuda", "/", cuerpo);
}

function vista() {
  const { partes, path } = parseRuta();
  if (path === "/") return paginaDashboard();
  if (path === "/verificaciones") return paginaVerificaciones();
  if (partes[0] === "verificaciones" && partes[1]) return paginaDetalleVerificacion(decodeURIComponent(partes[1]));
  if (path === "/rutas") return paginaRutas();
  if (path === "/rutas/nueva") return paginaEditarRuta("nueva");
  if (partes[0] === "rutas" && partes[1]) return paginaEditarRuta(decodeURIComponent(partes[1]));
  if (path === "/salidas") return paginaSalidas();
  if (path === "/salidas/nueva") return paginaCrearSalida("");
  if (partes[0] === "salidas" && partes[1] === "editar" && partes[2]) return paginaCrearSalida(decodeURIComponent(partes[2]));
  if (path === "/incidencias") return paginaIncidencias();
  if (partes[0] === "incidencias" && partes[1]) return paginaDetalleIncidencia(decodeURIComponent(partes[1]));
  if (path === "/usuarios") return paginaUsuarios();
  if (partes[0] === "usuarios" && partes[1]) return paginaDetalleUsuario(partes[1]);
  if (path === "/perfil") return paginaPerfil();
  if (path === "/aviso") return paginaAviso();
  if (path === "/ayuda") return paginaAyuda();
  if (path === "/tarifas") return paginaTarifas();
  if (path === "/monitoreo") return paginaMonitoreo();
  if (path === "/soporte") return paginaSoporte();
  if (path === "/unidades") return paginaUnidades();
  if (path === "/auditoria") return paginaAuditoria();
  if (estado.perfil.esSoporte) return paginaSoporte();
  return shell("Panel", "/", `<section class="tarjeta"><h1>Página no encontrada</h1><a class="boton" href="#/">Volver al dashboard</a></section>`);
}

function pintar() {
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

async function cargarVerificaciones() {
  try {
    estado.verificaciones = await FB.listarVerificaciones();
  } catch {
    estado.aviso = "No se pudieron cargar las verificaciones.";
  }
  estado.conteos.aprobadas = estado.verificaciones.filter((v) => v.estado === "Aprobada").length;
  estado.conteos.rechazadas = estado.verificaciones.filter((v) => v.estado === "Rechazada").length;
}

function aplicarCatalogo(c) {
  const nombreRuta = Object.fromEntries(c.rutas.map((r) => [r.id, r.nombre]));
  const nombreOperador = Object.fromEntries(c.operadores.map((o) => [o.uid, o.nombre]));
  const dos = (n) => String(n).padStart(2, "0");
  const textos = { programada: "Programada", enCurso: "En curso", finalizada: "Finalizada", cancelada: "Cancelada" };
  estado.operadores = c.operadores;
  estado.rutas = c.rutas.map((r) => ({ id: r.id, nombre: r.nombre, descripcion: r.descripcion, estado: r.activa ? "Activa" : "Inactiva", paradas: r.paradas }));
  estado.salidas = c.salidas
    .filter((s) => s.fecha)
    .sort((a, b) => a.fecha - b.fecha)
    .map((s) => ({
      id: s.id,
      rutaId: s.rutaId,
      ruta: nombreRuta[s.rutaId] || "Ruta eliminada",
      operadorId: s.operadorId,
      operador: nombreOperador[s.operadorId] || "—",
      fecha: `${s.fecha.getFullYear()}-${dos(s.fecha.getMonth() + 1)}-${dos(s.fecha.getDate())}`,
      hora: `${dos(s.fecha.getHours())}:${dos(s.fecha.getMinutes())}`,
      estado: textos[s.estado] || s.estado,
      capacidad: s.total,
      reservados: s.total - s.disponibles,
      unidadId: s.unidadId,
    }));
}

async function cargarCatalogo() {
  estado.catalogoCargando = true;
  try {
    aplicarCatalogo(await FB.cargarCatalogo());
  } catch {
    estado.aviso = "No se pudo cargar el catálogo.";
  }
  estado.catalogoCargando = false;
}

async function cargarIncidencias() {
  estado.incidenciasCargando = true;
  try {
    estado.incidencias = await FB.listarReportes();
  } catch {
    estado.aviso = "No se pudieron cargar las incidencias.";
    estado.incidencias = [];
  }
  estado.incidenciasCargando = false;
}

async function cargarUsuarios() {
  estado.usuariosCargando = true;
  try {
    estado.usuarios = await FB.listarUsuarios();
  } catch {
    estado.aviso = "No se pudieron cargar los usuarios.";
    estado.usuarios = [];
  }
  estado.usuariosCargando = false;
}

function repintarSinPerder() {
  leerBorradorRuta();
  leerBorradorSalida();
  pintar();
}

async function cargarExpediente() {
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

async function cargarCredencial() {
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

function manejar(accion, datos) {
  if (accion === "menu") {
    estado.menu = !estado.menu;
    pintar();
    return;
  }
  if (accion === "campana") {
    estado.campana = !estado.campana;
    pintar();
    return;
  }
  if (accion === "ir") {
    location.hash = datos.href;
    return;
  }
  if (accion === "entrar") {
    const correo = document.getElementById("login-correo")?.value.trim();
    const clave = document.getElementById("login-clave")?.value;
    if (!correo || !clave || estado.procesando) return;
    estado.procesando = true;
    estado.errorLogin = "";
    FB.iniciarSesion(correo, clave)
      .catch((error) => { estado.errorLogin = error.message; })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "salir") {
    FB.cerrarSesion();
    return;
  }
  if (accion === "ver-ruta") {
    estado.filtros.rutas.seleccion = datos.id;
    pintar();
    return;
  }
  if (accion === "tab-ver") {
    estado.filtros.verificaciones.tab = datos.tab;
    pintar();
    return;
  }
  if (accion === "doc-aprobar" || accion === "doc-rechazar") {
    const e = estado.expediente;
    const aprobar = accion === "doc-aprobar";
    const motivo = aprobar ? "" : (document.getElementById(`motivo-${datos.tipo}`)?.value || "").trim();
    if (!aprobar && !motivo) {
      estado.aviso = "Escribe el motivo para rechazar el documento.";
      pintar();
      return;
    }
    if (estado.procesando || !e.uid) return;
    estado.procesando = true;
    pintar();
    FB.decidirDocumento(e.uid, datos.tipo, aprobar, motivo)
      .then(() => { estado.aviso = aprobar ? "Documento aprobado." : "Documento rechazado."; })
      .catch(() => { estado.aviso = "No se pudo guardar la decisión."; })
      .finally(() => { estado.procesando = false; cargarExpediente(); });
    return;
  }
  if (accion === "aprobar" || accion === "rechazar") {
    const item = estado.verificaciones.find((v) => v.id === datos.id);
    if (!item || item.estado !== "Pendiente" || estado.procesando) return;
    const aprobar = accion === "aprobar";
    const motivo = aprobar ? "" : document.getElementById("motivo")?.value || "";
    if (!aprobar && !motivo) {
      estado.aviso = "Elige un motivo para rechazar.";
      pintar();
      return;
    }
    const pregunta = aprobar
      ? `¿Aprobar la cuenta de ${item.nombre} (${item.rol})? Podrá usar el servicio.`
      : `¿Rechazar la cuenta de ${item.nombre} (${item.rol}) por "${motivo}"?`;
    if (!window.confirm(pregunta)) return;
    estado.procesando = true;
    pintar();
    FB.decidir(item.uid, aprobar, motivo)
      .then(() => cargarVerificaciones())
      .then(() => {
        estado.aviso = aprobar ? `${item.nombre} aprobada.` : `${item.nombre} rechazada.`;
        location.hash = "#/verificaciones";
      })
      .catch((error) => { estado.aviso = mensajeError(error); })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "aud-abrir") {
    estado.auditoria.abierto = estado.auditoria.abierto === datos.id ? "" : datos.id;
    pintar();
    return;
  }
  if (accion === "uni-sel") {
    estado.unidad.seleccion = datos.id;
    estado.unidad.borrador = null;
    pintar();
    cargarDetalleUnidad(datos.id);
    return;
  }
  if (accion === "uni-nueva") {
    estado.unidad.seleccion = "";
    estado.unidad.borrador = { id: "", estado: "activa" };
    pintar();
    return;
  }
  if (accion === "uni-editar") {
    const u = estado.unidades.find((x) => x.id === estado.unidad.seleccion);
    if (u) estado.unidad.borrador = { ...u };
    pintar();
    return;
  }
  if (accion === "uni-guardar") {
    const leer = (id) => (document.getElementById(id)?.value || "").trim();
    const b = estado.unidad.borrador;
    const capacidad = Number(leer("uni-cap"));
    const anio = Number(leer("uni-anio"));
    if (!leer("uni-num") || !leer("uni-placas") || !Number.isInteger(capacidad) || capacidad < 1 || !Number.isInteger(anio)) {
      estado.aviso = "Revisa número económico, placas, año y capacidad.";
      pintar();
      return;
    }
    if (estado.procesando) return;
    estado.procesando = true;
    FB.guardarUnidad({ id: b?.id || "", numeroEconomico: leer("uni-num"), placas: leer("uni-placas").toUpperCase(), marca: leer("uni-marca"), modelo: leer("uni-modelo"), anio, capacidad, estado: leer("uni-estado") || "activa" })
      .then(async (id) => {
        await cargarUnidades();
        estado.unidad.borrador = null;
        estado.unidad.seleccion = id;
        estado.aviso = "Unidad guardada.";
        cargarDetalleUnidad(id);
      })
      .catch(() => { estado.aviso = "No se pudo guardar la unidad."; })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "uni-doc") {
    const id = estado.unidad.seleccion;
    const archivo = document.getElementById("doc-archivo")?.files?.[0];
    const vence = document.getElementById("doc-vence")?.value;
    const tipo = document.getElementById("doc-tipo")?.value;
    if (!id || !archivo || !vence || estado.procesando) return;
    estado.procesando = true;
    pintar();
    FB.guardarDocumentoUnidad(id, tipo, archivo, new Date(`${vence}T12:00`))
      .then(() => { estado.aviso = "Documento subido."; cargarDetalleUnidad(id); })
      .catch(() => { estado.aviso = "No se pudo subir el documento (imagen o PDF de menos de 10 MB)."; })
      .finally(() => { estado.procesando = false; cargarUnidades().then(pintar); });
    return;
  }
  if (accion === "uni-mant") {
    const id = estado.unidad.seleccion;
    const leer = (x) => (document.getElementById(x)?.value || "").trim();
    if (!id || !leer("mant-fecha") || !leer("mant-taller") || !leer("mant-tipo") || estado.procesando) return;
    const archivos = [...(document.getElementById("mant-evid")?.files || [])];
    estado.procesando = true;
    pintar();
    FB.agregarMantenimiento(id, {
      fecha: new Date(`${leer("mant-fecha")}T12:00`),
      taller: leer("mant-taller"),
      tipo: leer("mant-tipo"),
      kilometraje: Number(leer("mant-km")) || null,
      costo: Number(leer("mant-costo")) || null,
    }, archivos)
      .then(() => { estado.aviso = "Mantenimiento registrado."; cargarDetalleUnidad(id); })
      .catch(() => { estado.aviso = "No se pudo registrar el mantenimiento."; })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "caso-sel") {
    const so = estado.soporte;
    so.seleccion = datos.id;
    so.mensajes = [];
    if (so.dejarChat) so.dejarChat();
    FB.escucharMensajes(datos.id, (m) => {
      if (so.seleccion !== datos.id) return;
      so.mensajes = m;
      repintarSinPerder();
    }).then((dejar) => { so.dejarChat = dejar; });
    pintar();
    return;
  }
  if (accion === "caso-responder") {
    const so = estado.soporte;
    const texto = (document.getElementById("respuesta")?.value || "").trim();
    if (!texto || !so.seleccion || estado.procesando) return;
    estado.procesando = true;
    const caso = so.casos.find((c) => c.id === so.seleccion);
    FB.responderCaso(so.seleccion, texto.slice(0, 1000))
      .then(() => (caso?.estado === "abierto" ? FB.estadoCaso(so.seleccion, "enAtencion") : null))
      .catch(() => { estado.aviso = "No se pudo enviar la respuesta."; })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "caso-estado") {
    FB.estadoCaso(estado.soporte.seleccion, datos.estado)
      .catch(() => { estado.aviso = "No se pudo cambiar el estado."; });
    return;
  }
  if (accion === "caso-cancelar-salida") {
    if (estado.procesando || !window.confirm("¿Cancelar la salida? Los pasajeros verán que se canceló.")) return;
    estado.procesando = true;
    FB.cancelarSalida(datos.id)
      .then(() => { estado.aviso = "Salida cancelada."; })
      .catch(() => { estado.aviso = "No se pudo cancelar la salida."; })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "crear-soporte") {
    const nombre = (document.getElementById("sop-nombre")?.value || "").trim();
    const correo = (document.getElementById("sop-correo")?.value || "").trim();
    if (!nombre || !correo || estado.procesando) return;
    estado.procesando = true;
    pintar();
    FB.crearCuentaSoporte(correo, nombre)
      .then((r) => { estado.soporte.enlace = r.enlace; estado.aviso = "Cuenta de soporte creada."; })
      .catch((error) => { estado.aviso = mensajeError(error); })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "mon-sel") {
    const m = estado.monitoreo;
    m.seleccion = datos.id;
    m.detalle = null;
    pintar();
    FB.detalleSalida(datos.id)
      .then((d) => { if (m.seleccion === datos.id) m.detalle = d; })
      .catch(() => { estado.aviso = "No se pudo cargar el detalle."; })
      .finally(pintar);
    return;
  }
  if (accion === "mon-recalcular") {
    if (estado.procesando) return;
    estado.procesando = true;
    pintar();
    FB.recalcularKpisDeHoy()
      .then(() => cargarMonitoreo())
      .then(() => { estado.aviso = "KPIs de hoy calculados."; })
      .catch(() => { estado.aviso = "No se pudieron calcular los KPIs."; })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "guardar-tarifas") {
    const numero = (id) => Number(document.getElementById(id)?.value);
    const base = numero("tar-base");
    const costoKm = numero("tar-km");
    const porcentaje = numero("tar-op");
    const t = estado.tarifas;
    if (![base, costoKm, porcentaje].every(Number.isFinite) || base < 0 || costoKm < 0 || porcentaje < 0 || porcentaje > 100) {
      t.error = "Revisa los valores: no pueden ser negativos y el porcentaje va de 0 a 100.";
      pintar();
      return;
    }
    if (estado.procesando) return;
    estado.procesando = true;
    t.error = "";
    pintar();
    const regla = { base, costoKm, porcentajeOperador: porcentaje / 100 };
    FB.guardarTarifas(regla)
      .then(() => { t.regla = regla; estado.aviso = "Fórmula guardada."; })
      .catch(() => { t.error = "No se pudo guardar la fórmula."; })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "agregar-parada") {
    leerBorradorRuta();
    estado.borradorRuta.paradas.push({ nombre: "", lat: "", lng: "" });
    pintar();
    return;
  }
  if (accion === "quitar-parada") {
    leerBorradorRuta();
    if (estado.borradorRuta.paradas.length <= 2) {
      estado.borradorRuta.error = "Se requieren al menos 2 paradas.";
      pintar();
      return;
    }
    const [quitada] = estado.borradorRuta.paradas.splice(Number(datos.indice), 1);
    if (quitada.id) estado.borradorRuta.eliminadas.push(quitada.id);
    pintar();
    return;
  }
  if (accion === "mover-parada") {
    leerBorradorRuta();
    const i = Number(datos.indice);
    const j = i + Number(datos.dir);
    const paradas = estado.borradorRuta.paradas;
    if (j >= 0 && j < paradas.length) [paradas[i], paradas[j]] = [paradas[j], paradas[i]];
    pintar();
    return;
  }
  if (accion === "guardar-ruta") {
    leerBorradorRuta();
    const b = estado.borradorRuta;
    b.error = errorDeRuta(b);
    if (b.error || estado.procesando) {
      pintar();
      return;
    }
    estado.procesando = true;
    pintar();
    FB.guardarRuta({
      id: b.id === "nueva" ? "" : b.id,
      nombre: b.nombre,
      descripcion: b.descripcion,
      activa: b.activa,
      paradas: b.paradas.map((p) => ({ id: p.id, nombre: p.nombre, lat: Number(p.lat), lng: Number(p.lng) })),
      eliminadas: b.eliminadas,
    })
      .then(async (rutaId) => {
        estado.borradorRuta = null;
        estado.filtros.rutas.seleccion = rutaId;
        await cargarCatalogo();
        estado.aviso = "Ruta guardada.";
        location.hash = "#/rutas";
      })
      .catch((error) => { b.error = mensajeError(error, "No se pudo guardar la ruta."); })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "tab-salida") {
    estado.filtros.salidas.tab = datos.tab;
    pintar();
    return;
  }
  if (accion === "sel-salida") {
    estado.filtros.salidas.seleccion = datos.id;
    pintar();
    return;
  }
  if (accion === "publicar-salida") {
    leerBorradorSalida();
    const b = estado.borradorSalida;
    if (errorDeSalida(b) || estado.procesando) {
      pintar();
      return;
    }
    estado.procesando = true;
    pintar();
    const unidadSel = estado.unidades.find((u) => u.id === b.unidadId);
    FB.guardarSalida({ id: b.id, rutaId: b.rutaId, operadorId: b.operadorId, fecha: new Date(`${b.fecha}T${b.hora}`), total: Number(b.capacidad), unidadId: b.unidadId, unidad: unidadSel ? nombreUnidad(unidadSel) : "" })
      .then(async () => {
        estado.filtros.salidas.fecha = b.fecha;
        estado.borradorSalida = null;
        await cargarCatalogo();
        estado.aviso = b.id ? "Salida actualizada." : "Salida publicada.";
        location.hash = "#/salidas";
      })
      .catch((error) => { estado.aviso = mensajeError(error, "No se pudo guardar la salida."); })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "cancelar-salida") {
    if (estado.procesando || !window.confirm("¿Cancelar esta salida? Los estudiantes ya no podrán reservarla.")) return;
    estado.procesando = true;
    pintar();
    FB.cancelarSalida(datos.id)
      .then(() => cargarCatalogo())
      .then(() => { estado.aviso = "Salida cancelada."; })
      .catch((error) => { estado.aviso = mensajeError(error, "No se pudo cancelar la salida."); })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "guardar-estado-reporte") {
    const item = estado.incidencias.find((i) => i.id === datos.id);
    const nuevo = document.getElementById("inc-estado")?.value;
    if (!item || !nuevo || estado.procesando) return;
    estado.procesando = true;
    pintar();
    FB.actualizarReporte(item.id, nuevo)
      .then(() => cargarIncidencias())
      .then(() => { estado.aviso = "Estado del reporte actualizado."; })
      .catch((error) => { estado.aviso = mensajeError(error, "No se pudo actualizar el reporte."); })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "cerrar-reporte") {
    const item = estado.incidencias.find((i) => i.id === datos.id);
    if (!item || estado.procesando) return;
    estado.procesando = true;
    pintar();
    FB.actualizarReporte(item.id, "Cerrado")
      .then(() => cargarIncidencias())
      .then(() => { estado.aviso = `${item.id} cerrado.`; })
      .catch((error) => { estado.aviso = mensajeError(error, "No se pudo cerrar el reporte."); })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "tab-usuario") {
    estado.filtros.usuarios.tab = datos.tab;
    pintar();
    return;
  }
  if (accion === "guardar-perfil") {
    const nombre = document.getElementById("per-nombre").value.trim();
    const tel = document.getElementById("per-tel").value.trim();
    if (nombre.length < 3 || tel.replace(/\D/g, "").length < 10) {
      estado.aviso = "Revisa el nombre y que el teléfono tenga 10 dígitos.";
      pintar();
      return;
    }
    FB.guardarPerfil(nombre, tel)
      .then(() => {
        const palabras = nombre.split(/\s+/).filter(Boolean);
        estado.perfil.nombre = nombre;
        estado.perfil.corto = palabras.slice(0, 2).join(" ");
        estado.perfil.iniciales = palabras.slice(0, 2).map((x) => x[0]).join("").toUpperCase();
        estado.perfil.telefono = tel;
        estado.aviso = "Datos guardados.";
      })
      .catch((error) => { estado.aviso = mensajeError(error, "No se pudieron guardar tus datos."); })
      .finally(pintar);
    return;
  }
  if (accion === "cambiar-clave") {
    const actual = document.getElementById("per-actual").value;
    const nueva = document.getElementById("per-nueva").value;
    const confirma = document.getElementById("per-confirma").value;
    if (!actual || nueva.length < 8 || nueva !== confirma) {
      estado.aviso = "Escribe tu contraseña actual; la nueva debe tener 8 caracteres y coincidir.";
      pintar();
      return;
    }
    FB.cambiarClave(actual, nueva)
      .then(() => { estado.aviso = "Contraseña actualizada."; })
      .catch((error) => { estado.aviso = mensajeError(error, "No se pudo cambiar la contraseña."); })
      .finally(pintar);
  }
}

document.getElementById("app").addEventListener("click", (evento) => {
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
  if (filtro === "verificaciones") estado.filtros.verificaciones.texto = valor;
  if (filtro === "rutas") estado.filtros.rutas.texto = valor;
  if (filtro === "salidas") estado.filtros.salidas.texto = valor;
  if (filtro === "incidencias") estado.filtros.incidencias.texto = valor;
  if (filtro === "usuarios") estado.filtros.usuarios.texto = valor;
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
  if (filtro === "ver-rol") estado.filtros.verificaciones.rol = valor;
  if (filtro === "sal-fecha") estado.filtros.salidas.fecha = valor;
  if (filtro === "sal-ruta") estado.filtros.salidas.ruta = valor;
  if (filtro === "inc-estado") estado.filtros.incidencias.estado = valor;
  if (filtro === "inc-tipo") estado.filtros.incidencias.tipo = valor;
  if (filtro === "usr-rol") estado.filtros.usuarios.rol = valor;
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
  if (evento.target.id === "form-unidad") manejar("uni-guardar", {});
  if (evento.target.id === "form-doc-unidad") manejar("uni-doc", {});
  if (evento.target.id === "form-mant") manejar("uni-mant", {});
});

window.addEventListener("hashchange", () => {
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
  if (estado.sesion && path === "/monitoreo") cargarMonitoreo().then(pintar);
  if (estado.sesion && path === "/soporte") cargarSoporte();
  if (estado.sesion && path === "/auditoria") {
    estado.auditoria.cargando = true;
    pintar();
    cargarAuditoria().then(pintar);
  }
  if (estado.sesion && (path === "/unidades" || path.startsWith("/salidas"))) cargarUnidades().then(repintarSinPerder);
  if (estado.sesion && path === "/tarifas") {
    estado.tarifas.cargando = true;
    pintar();
    cargarTarifas().then(pintar);
  }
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
    estado.cargandoSesion = false;
    estado.sesion = Boolean(perfil);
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
    cargarCredencial();
    cargarExpediente();
  });
});
