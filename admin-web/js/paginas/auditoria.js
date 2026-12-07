import { FB } from "../firebase.js";
import { estado } from "../estado.js";
import { shell } from "../layout.js";
import { encabezado, esc } from "../util.js";

export const ACCIONES_AUDITORIA = {
  cambiar_rol: "Cambio de rol",
  cambiar_verificacion: "Verificación de cuenta",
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
