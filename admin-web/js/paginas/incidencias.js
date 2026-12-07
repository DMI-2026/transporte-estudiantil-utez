import { FB } from "../firebase.js";
import { urlSegura } from "../seguro.js";
import { estado } from "../estado.js";
import { shell } from "../layout.js";
import { encabezado, esc, punto } from "../util.js";

export function paginaIncidencias() {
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

export function paginaDetalleIncidencia(id) {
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

export async function cargarIncidencias() {
  estado.incidenciasCargando = true;
  try {
    estado.incidencias = await FB.listarReportes();
  } catch {
    estado.aviso = "No se pudieron cargar las incidencias.";
    estado.incidencias = [];
  }
  estado.incidenciasCargando = false;
}
