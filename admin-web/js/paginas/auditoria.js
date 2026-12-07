import { FB } from "../firebase.js";
import { estado } from "../estado.js";
import { paginar } from "../paginador.js";
import { shell } from "../layout.js";
import { encabezado, esc, ficha, icono, modal } from "../util.js";

export const ACCIONES_AUDITORIA = {
  cambiar_rol: "Cambio de rol",
  cambiar_verificacion: "Verificación de cuenta",
  cambiar_acceso: "Acceso de cuenta",
  cancelar_salida: "Salida cancelada",
  editar_tarifas: "Tarifas editadas",
};

export function nombreAccion(a) {
  if (ACCIONES_AUDITORIA[a]) return ACCIONES_AUDITORIA[a];
  const [verbo, ...resto] = String(a).split("_");
  const v = { crear: "Alta", editar: "Edición", eliminar: "Baja" }[verbo] || verbo;
  return `${v} de ${resto.join(" ")}`;
}

export function paginaAuditoria() {
  const au = estado.auditoria;
  if (au.cargando) return shell("Auditoría", "/auditoria", "<p class='nota'>Cargando bitácora…</p>");
  const nombres = Object.fromEntries(estado.usuarios.map((u) => [u.uid ?? u.id, u.nombre]));
  const quien = (uid) => (uid ? nombres[uid] || uid : "Sistema");
  const texto = au.texto.trim().toLowerCase();
  const acciones = [...new Set(au.eventos.map((e) => e.accion))].sort();
  const lista = au.eventos.filter((e) => {
    const coincide = !texto || `${e.busqueda || ""} ${quien(e.usuarioId)}`.toLowerCase().includes(texto);
    return coincide && (au.accion === "todas" || e.accion === au.accion);
  });
  const fecha = (d) => (d ? d.toLocaleString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
  const valorTexto = (v) => (v === undefined || v === null ? "—" : typeof v === "object" ? (v.seconds !== undefined ? new Date(v.seconds * 1000).toLocaleString("es-MX") : JSON.stringify(v)) : String(v));
  const tablaCambios = (antes, despues) => {
    const campos = [...new Set([...Object.keys(antes || {}), ...Object.keys(despues || {})])];
    if (!campos.length) return `<p class="nota">Sin detalle.</p>`;
    return `<table class="cambios"><thead><tr><th>Campo</th><th>Antes</th><th>Después</th></tr></thead><tbody>${campos.map((c) => `<tr><td>${esc(c)}</td><td>${esc(valorTexto(antes?.[c]))}</td><td><strong>${esc(valorTexto(despues?.[c]))}</strong></td></tr>`).join("")}</tbody></table>`;
  };
  const abierto = au.eventos.find((e) => e.id === au.abierto);
  const modalDetalle = abierto
    ? modal("Detalle del cambio", `
        ${ficha([["Cuándo", esc(fecha(abierto.fecha))], ["Quién", esc(quien(abierto.usuarioId))], ["Acción", esc(nombreAccion(abierto.accion))], ["Documento", `${esc(abierto.entidad)} · ${esc(abierto.entidadId)}`]])}
        <h3>Cambios</h3>
        ${tablaCambios(abierto.datosPrevios, abierto.datosNuevos)}
        <div class="modal-pie"><button type="button" class="boton-linea" data-accion="aud-cerrar">Cerrar</button></div>`, "aud-cerrar")
    : "";
  const pag = paginar("auditoria", lista);
  const cuerpo = `
    ${encabezado("Bitácora de auditoría", "Cambios de roles, verificaciones, rutas, salidas, tarifas y unidades, con quién los hizo. No se puede editar ni borrar.")}
    <div class="herramientas">
      <label class="buscar">Buscar <input id="busca-aud" data-filtro="aud-texto" placeholder="Usuario, acción o documento" value="${esc(au.texto)}"></label>
      <select class="campo" data-filtro="aud-accion"><option value="todas">Todas las acciones</option>${acciones.map((a) => `<option value="${esc(a)}" ${au.accion === a ? "selected" : ""}>${esc(nombreAccion(a))}</option>`).join("")}</select>
      <select class="campo" data-filtro="aud-dias">${[1, 7, 30, 90].map((d) => `<option value="${d}" ${au.dias === d ? "selected" : ""}>Últimos ${d} ${d === 1 ? "día" : "días"}</option>`).join("")}</select>
    </div>
    <div class="tarjeta tabla-caja"><table>
      <thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Documento</th><th>Ver</th></tr></thead>
      <tbody>${pag.filas.map((e) => `<tr><td>${esc(fecha(e.fecha))}</td><td>${esc(quien(e.usuarioId))}</td><td>${esc(nombreAccion(e.accion))}</td><td>${esc(e.entidad)} · ${esc(e.entidadId)}</td><td><button class="boton-icono" data-accion="aud-abrir" data-id="${esc(e.id)}" title="Ver detalle" aria-label="Ver detalle del cambio">${icono("ojo")}</button></td></tr>`).join("") || `<tr><td colspan="5">No hay cambios registrados en este periodo.</td></tr>`}</tbody>
    </table></div>
    ${pag.pie}
    ${modalDetalle}`;
  return shell("Auditoría", "/auditoria", cuerpo);
}

export async function cargarAuditoria() {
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
