import { estado } from "./estado.js";

export function hoyISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function esc(valor) {
  return String(valor ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function parseRuta() {
  const raw = (location.hash || "#/").slice(1) || "/";
  const partes = raw.split("/").filter(Boolean);
  return { partes, path: `/${partes.join("/")}` };
}

export function icono(nombre) {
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
    dobleIzq: `<path d="m11 6-6 6 6 6M18 6l-6 6 6 6"/>`,
    dobleDer: `<path d="m13 6 6 6-6 6M6 6l6 6-6 6"/>`,
    pantalla: `<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>`,
    pantallaSalir: `<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>`,
    cerrarSesion: `<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4"/><path d="M15 8l4 4-4 4M19 12H9"/>`,
    flecha: `<path d="M5 12h14M13 6l6 6-6 6"/>`,
    candado: `<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>`,
    izq: `<path d="m15 6-6 6 6 6"/>`,
    der: `<path d="m9 6 6 6-6 6"/>`,
    correo: `<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>`,
    telefono: `<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>`,
    escuela: `<path d="M3 9l9-5 9 5-9 5-9-5z"/><path d="M7 11.5V16c0 1.5 2.2 3 5 3s5-1.5 5-3v-4.5"/>`,
    escudo: `<path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6l8-3z"/><path d="m9 12 2 2 4-4"/>`,
    reloj: `<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>`,
    mas: `<path d="M12 5v14M5 12h14"/>`,
    doc: `<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>`,
    llave: `<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>`,
    ojo: `<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/>`,
    editar: `<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>`,
    cerrar: `<path d="M6 6l12 12M18 6 6 18"/>`,
    basura: `<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12h10l1-12M9 7V4h6v3"/>`,
    campana: `<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16z"/><path d="M10 19a2 2 0 0 0 4 0"/>`,
  };
  return `<svg ${comun}>${trazos[nombre] || ""}</svg>`;
}

export function punto(estadoTexto) {
  const clases = {
    pendiente: "pendiente",
    aprobada: "aprobada",
    rechazada: "rechazada",
    "en curso": "en-curso",
    programada: "programada",
    finalizada: "cerrado",
    "aún no sale": "programada",
    "con problema": "rechazada",
    "sin señal": "limitado",
    "finalizada o cancelada": "cerrado",
    activa: "activo",
    suspendido: "rechazada",
    suspendida: "rechazada",
    "en taller": "pendiente",
    baja: "rechazada",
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
  return `<span class="estado ${clave}"><i class="punto ${clave}"></i>${esc(estadoTexto)}</span>`;
}

export function pendientes() {
  return estado.verificaciones.filter((item) => item.estado === "Pendiente");
}

export function salidasDeHoy() {
  return estado.salidas.filter((item) => item.fecha === hoyISO());
}

/** El título vive en el encabezado de la página (layout.js); aquí solo queda la acción. */
/** El título vive en el encabezado superior (layout.js); la vista ya no pinta uno propio. */
export function encabezado() {
  return "";
}

export function dinero(n) {
  return `$${Number(n || 0).toFixed(2)} MXN`;
}

export function porcentaje(x) {
  return typeof x === "number" ? `${Math.round(x * 1000) / 10}%` : "—";
}

export function hora(d) {
  return d ? d.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" }) : "—";
}

/**
 * Ventana modal. `cerrar` es la acción que la cierra (botón, clic fuera o Esc).
 * El contenido va dentro de la vista, el fondo es fixed.
 */
export function modal(titulo, contenido, cerrar) {
  return `<div class="modal-fondo" data-cerrar="${esc(cerrar)}">
    <div class="modal" role="dialog" aria-modal="true" aria-label="${esc(titulo)}">
      <div class="modal-cab"><h2>${esc(titulo)}</h2><button type="button" class="icono-btn" data-accion="${esc(cerrar)}" aria-label="Cerrar">${icono("cerrar")}</button></div>
      ${contenido}
    </div>
  </div>`;
}

/** Indicador con icono en círculo; con `href` es un enlace a su sección. `color` tiñe el icono. */
export function kpi(href, ico, etiqueta, numero, nota = "", color = "") {
  const estilo = color ? ` style="color:${color};background:${color}1f"` : "";
  const interior = `<span class="kpi-ico"${estilo}>${icono(ico)}</span><span class="kpi-txt"><small>${esc(etiqueta)}</small><strong>${numero}</strong>${nota ? `<em>${nota}</em>` : ""}</span>`;
  return href ? `<a class="kpi" href="${href}">${interior}</a>` : `<div class="kpi">${interior}</div>`;
}

/** Datos en dos columnas (etiqueta pequeña y valor). Los valores deben venir escapados. */
export function ficha(pares) {
  return `<dl class="ficha">${pares.map(([k, v]) => `<div><dt>${k}</dt><dd>${v || "—"}</dd></div>`).join("")}</dl>`;
}

/** Celda de tabla con icono en círculo, texto y detalle opcional. */
export function celdaIcono(ico, texto, detalle = "") {
  return `<span class="celda-ico"><span class="aviso-ico chico">${icono(ico)}</span><span class="aviso-txt"><strong>${esc(texto)}</strong>${detalle ? `<small>${esc(detalle)}</small>` : ""}</span></span>`;
}

/** Celda de tabla con las iniciales de una persona. */
export function celdaPersona(nombre, detalle = "") {
  const iniciales = String(nombre).split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
  return `<span class="celda-ico"><span class="aviso-ico chico persona">${esc(iniciales)}</span><span class="aviso-txt"><strong>${esc(nombre)}</strong>${detalle ? `<small>${esc(detalle)}</small>` : ""}</span></span>`;
}
