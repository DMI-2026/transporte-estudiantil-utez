import { FB } from "../firebase.js";
import { urlSegura } from "../seguro.js";
import { estado } from "../estado.js";
import { paginar } from "../paginador.js";
import { shell } from "../layout.js";
import { celdaIcono, encabezado, esc, ficha, icono, punto } from "../util.js";

export function paginaIncidencias() {
  if (estado.incidenciasCargando) {
    return shell("Incidencias", "/incidencias", "<p class='nota'>Cargando incidencias…</p>");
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
  const pag = paginar("incidencias", lista);
  const tipos = [...new Set(estado.incidencias.map((i) => i.categoria))];
  const cuerpo = `
    ${encabezado("Incidencias", "Centraliza reportes y actualiza su estado en Firestore.")}
    <div class="pastillas">
      ${[["todos", "Todos", estado.incidencias.length], ["Abierto", "Abiertos", abiertos.length], ["En revisión", "En revisión", revision.length], ["Cerrado", "Cerrados", cerrados.length]].map(([valor, texto, n]) => `<button class="chip ${f.estado === valor ? "activa" : ""}" data-accion="tab-inc-estado" data-valor="${valor}">${texto} · ${n}</button>`).join("")}
    </div>
    <div class="herramientas">
      <label class="buscar">Buscar <input id="busca-inc" data-filtro="incidencias" placeholder="Folio, categoría o ruta" value="${esc(f.texto)}"></label>
      <select class="campo" data-filtro="inc-tipo"><option value="todos">Todos los tipos</option>${tipos.map((tipo) => `<option ${f.tipo === tipo ? "selected" : ""}>${esc(tipo)}</option>`).join("")}</select>
    </div>
    <div class="tarjeta tabla-caja"><table>
      <thead><tr><th>Folio / fecha</th><th>Categoría</th><th>Ruta / unidad</th><th>Autor</th><th>Salida</th><th>Estado</th></tr></thead>
      <tbody>${pag.filas.map((item) => `<tr class="fila" data-accion="ir" data-href="#/incidencias/${item.id}"><td>${celdaIcono("alerta", item.id, item.fecha)}</td><td>${esc(item.categoria)}</td><td>${esc(item.ruta)} / ${esc(item.unidad)}</td><td>${esc(item.autor)}</td><td>${esc(item.salida)}</td><td>${punto(item.estado)}</td></tr>`).join("") || `<tr><td colspan="6">Ningún reporte coincide.</td></tr>`}</tbody>
    </table></div>
    ${pag.pie}`;
  return shell("Incidencias", "/incidencias", cuerpo);
}

export function paginaDetalleIncidencia(id) {
  const item = estado.incidencias.find((i) => i.id === id);
  if (!item) return shell("Incidencias", "/incidencias", `<p>No está el folio ${esc(id)}.</p>`);
  const cerrado = item.estado === "Cerrado";
  const cuerpo = `
    <a class="volver" href="#/incidencias">‹ Incidencias</a>
    ${encabezado(`${esc(item.id)} · ${esc(item.categoria)}`, "")}
    <div class="dos">
      <div>
        <section class="tarjeta">
          <div class="perfil-etiquetas">${punto(item.estado)}<span class="chip">${esc(item.categoria)}</span></div>
          <div class="meta-reporte"><span>${icono("reloj")} ${esc(item.fechaLarga)}</span><span>${icono("user")} Reportó: ${esc(item.autorLargo)}</span></div>
          <h2>Descripción del reporte</h2>
          <p>${esc(item.descripcion)}</p>
          ${ficha([["Ruta", esc(item.ruta)], ["Salida", esc(item.salida)], ["Unidad", esc(item.unidad)]])}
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
  return shell(`${item.id} · ${item.categoria}`, "/incidencias", cuerpo);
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
