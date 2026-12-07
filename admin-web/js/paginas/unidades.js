import { FB } from "../firebase.js";
import { urlSegura } from "../seguro.js";
import { estado } from "../estado.js";
import { paginar } from "../paginador.js";
import { shell } from "../layout.js";
import { pintar } from "../render.js";
import { celdaIcono, dinero, esc, icono, modal, punto } from "../util.js";

export const DOCS_UNIDAD = { tarjetaCirculacion: "Tarjeta de circulación", refrendo: "Refrendo", seguro: "Seguro", verificacion: "Verificación vehicular", permiso: "Permiso de transporte" };

export const ESTADOS_UNIDAD = { activa: "Activa", enTaller: "En taller", baja: "Baja" };

export function nombreUnidad(u) {
  return `${u.numeroEconomico || "—"} · ${u.placas || ""}`.trim();
}

const fechaCorta = (d) => (d ? d.toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" }) : "—");

/** Vigente, por vencer (30 días o menos) o vencido, según la fecha de cada documento. */
function estadoDocumento(doc) {
  if (!doc) return { texto: "Sin subir", clase: "limitado" };
  if (!doc.vence) return { texto: "Sin fecha", clase: "limitado" };
  const ahora = Date.now();
  if (doc.vence.getTime() <= ahora) return { texto: "Vencido", clase: "rechazada" };
  if (doc.vence.getTime() - ahora <= 30 * 24 * 60 * 60 * 1000) return { texto: "Vence pronto", clase: "pendiente" };
  return { texto: "Vigente", clase: "aprobada" };
}

function estadoDocs(u) {
  const v = u.vencimientos || {};
  const nombres = (l) => l.map((t) => DOCS_UNIDAD[t] || t).join(", ");
  if (v.vencidos?.length) return `<span class="estado rechazada" title="${esc(nombres(v.vencidos))}"><i class="punto rechazada"></i>Vencido · ${v.vencidos.length}</span>`;
  if (v.porVencer?.length) return `<span class="estado pendiente" title="${esc(nombres(v.porVencer))}"><i class="punto pendiente"></i>Vence pronto · ${v.porVencer.length}</span>`;
  return `<span class="estado aprobada"><i class="punto aprobada"></i>Al día</span>`;
}

function modalDocumento() {
  return modal("Agregar documento", `
    <form id="form-doc-unidad">
      <div class="fila-form">
        <div class="grupo-campo"><label for="doc-tipo">Documento</label><select id="doc-tipo">${Object.entries(DOCS_UNIDAD).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></div>
        <div class="grupo-campo"><label for="doc-vence">Vence</label><input id="doc-vence" type="date" required></div>
        <div class="grupo-campo" style="grid-column:1/-1"><label for="doc-archivo">Archivo (imagen o PDF)</label><input id="doc-archivo" type="file" accept="image/*,application/pdf" required></div>
      </div>
      <div class="modal-pie"><button type="button" class="boton-linea" data-accion="uni-modal-cerrar">Cancelar</button><button class="boton" type="submit" ${estado.procesando ? "disabled" : ""}>Subir documento</button></div>
    </form>`, "uni-modal-cerrar");
}

function modalMantenimiento() {
  return modal("Registrar mantenimiento", `
    <form id="form-mant">
      <div class="fila-form">
        <div class="grupo-campo"><label for="mant-fecha">Fecha</label><input id="mant-fecha" type="date" required></div>
        <div class="grupo-campo"><label for="mant-taller">Taller</label><input id="mant-taller" required></div>
        <div class="grupo-campo"><label for="mant-tipo">Servicio</label><input id="mant-tipo" placeholder="Afinación, frenos…" required></div>
        <div class="grupo-campo"><label for="mant-km">Kilometraje</label><input id="mant-km" inputmode="numeric"></div>
        <div class="grupo-campo"><label for="mant-costo">Costo (MXN)</label><input id="mant-costo" inputmode="decimal"></div>
        <div class="grupo-campo"><label for="mant-evid">Evidencias</label><input id="mant-evid" type="file" accept="image/*,application/pdf" multiple></div>
      </div>
      <div class="modal-pie"><button type="button" class="boton-linea" data-accion="uni-modal-cerrar">Cancelar</button><button class="boton" type="submit" ${estado.procesando ? "disabled" : ""}>Registrar mantenimiento</button></div>
    </form>`, "uni-modal-cerrar");
}

function formularioUnidad() {
  const b = estado.unidad.borrador;
  if (!b) return "";
  const campos = [["uni-num", "Número económico", b.numeroEconomico], ["uni-placas", "Placas", b.placas], ["uni-marca", "Marca", b.marca], ["uni-modelo", "Modelo", b.modelo], ["uni-anio", "Año", b.anio], ["uni-cap", "Capacidad (asientos)", b.capacidad]]
    .map(([id, et, v]) => `<div class="grupo-campo"><label for="${id}">${et}</label><input id="${id}" value="${esc(v ?? "")}" ${id === "uni-anio" || id === "uni-cap" ? 'inputmode="numeric"' : ""}></div>`).join("");
  return modal(b.id ? "Editar unidad" : "Nueva unidad", `
    <form id="form-unidad">
      <div class="fila-form">${campos}
        <div class="grupo-campo"><label for="uni-estado">Estado</label><select id="uni-estado">${Object.entries(ESTADOS_UNIDAD).map(([k, v]) => `<option value="${k}" ${b.estado === k ? "selected" : ""}>${v}</option>`).join("")}</select></div>
      </div>
      <p class="nota">Los documentos y los mantenimientos se registran en el detalle de la unidad, después de guardarla.</p>
      <div class="modal-pie">
        <button type="button" class="boton-linea" data-accion="uni-cancelar">Cancelar</button>
        <button class="boton" type="submit" ${estado.procesando ? "disabled" : ""}>Guardar unidad</button>
      </div>
    </form>`, "uni-cancelar");
}

/** Situación de los documentos de una unidad: vencidos, por vencer o al día. */
function categoriaDocs(u) {
  if (u.vencimientos?.vencidos?.length) return "vencidos";
  if (u.vencimientos?.porVencer?.length) return "porVencer";
  return "aldia";
}

export function paginaUnidades() {
  const f = estado.filtros.unidades;
  const q = f.texto.trim().toLowerCase();
  const lista = estado.unidades.filter((u) => {
    const texto = !q || `${u.numeroEconomico} ${u.placas} ${u.marca} ${u.modelo} ${u.anio}`.toLowerCase().includes(q);
    const est = f.estado === "todas" || u.estado === f.estado;
    const docs = f.docs === "todos" || categoriaDocs(u) === f.docs;
    return texto && est && docs;
  });
  const cuenta = (e) => (e === "todas" ? estado.unidades.length : estado.unidades.filter((u) => u.estado === e).length);
  const chips = [["todas", "Todas"], ...Object.entries(ESTADOS_UNIDAD)].map(([valor, texto]) => `<button class="chip ${f.estado === valor ? "activa" : ""}" data-accion="tab-uni-estado" data-valor="${valor}">${texto} · ${cuenta(valor)}</button>`).join("");
  const pag = paginar("unidades", lista);
  const cuerpo = `
    <div class="pastillas">${chips}</div>
    <div class="herramientas">
      <label class="buscar">Buscar <input id="busca-unidad" data-filtro="unidades" placeholder="Número económico, placas, marca o modelo" value="${esc(f.texto)}"></label>
      <select class="campo" data-filtro="uni-docs" aria-label="Filtrar por documentos">${[["todos", "Todos los documentos"], ["aldia", "Documentos al día"], ["porVencer", "Vencen pronto"], ["vencidos", "Con vencidos"]].map(([v, t]) => `<option value="${v}" ${f.docs === v ? "selected" : ""}>${t}</option>`).join("")}</select>
    </div>
    <div class="tarjeta tabla-caja"><table>
      <thead><tr><th>Unidad</th><th>Vehículo</th><th>Capacidad</th><th>Estado</th><th>Documentos</th></tr></thead>
      <tbody>${pag.filas.map((u) => `<tr class="fila" data-accion="ir" data-href="#/unidades/${esc(u.id)}"><td>${celdaIcono("bus", nombreUnidad(u))}</td><td>${esc(`${u.marca || ""} ${u.modelo || ""}`.trim() || "—")}</td><td>${esc(u.capacidad)}</td><td>${punto(ESTADOS_UNIDAD[u.estado] || u.estado)}</td><td>${estadoDocs(u)}</td></tr>`).join("") || `<tr><td colspan="5">${estado.unidades.length ? "No hay unidades con esos filtros." : "No hay unidades. Crea la primera con «Nuevo»."}</td></tr>`}</tbody>
    </table></div>
    ${pag.pie}
    ${formularioUnidad()}`;
  return shell("Unidades", "/unidades", cuerpo);
}

export function paginaDetalleUnidad(id) {
  const un = estado.unidad;
  const sel = estado.unidades.find((u) => u.id === id);
  if (!sel) return shell("Unidades", "/unidades", `<a class="volver" href="#/unidades">‹ Unidades</a><p>${estado.unidades.length ? "No está esa unidad." : "Cargando unidad…"}</p>`);
  if (un.seleccion !== id) {
    un.seleccion = id;
    un.detalle = null;
    cargarDetalleUnidad(id);
  }
  const d = un.detalle;
  const filaDoc = ([tipo, et]) => {
    const doc = d.documentos.find((x) => x.tipo === tipo);
    const e = estadoDocumento(doc);
    return `<tr><td>${et}</td><td><span class="estado"><i class="punto ${e.clase}"></i>${e.texto}</span></td><td>${doc ? esc(fechaCorta(doc.vence)) : "—"}</td><td>${doc && urlSegura(doc.url) ? `<a class="boton-icono" href="${esc(urlSegura(doc.url))}" target="_blank" rel="noopener" title="Ver documento" aria-label="Ver ${esc(et)}">${icono("ojo")}</a>` : ""}</td></tr>`;
  };
  const documentos = !d ? "<p class='nota'>Cargando…</p>" : `
    <table><thead><tr><th>Documento</th><th>Estado</th><th>Vence</th><th></th></tr></thead><tbody>${Object.entries(DOCS_UNIDAD).map(filaDoc).join("")}</tbody></table>
    <p class="nota" style="margin-top:8px">Al subir un documento se guarda su fecha de vencimiento. Cada día a las 07:00 se revisan; 30 días antes se avisa a la administración y una unidad con un documento vencido no se puede asignar a salidas.</p>
`;
  const mantenimientos = !d ? "<p class='nota'>Cargando…</p>" : `
    ${d.mantenimientos.length ? `<ul class="lista-simple">${d.mantenimientos.map((m) => `<li><strong>${esc(m.tipo)}</strong> · ${esc(fechaCorta(m.fecha))}<br><span class="nota">${esc(m.taller)}${m.kilometraje ? ` · ${esc(m.kilometraje)} km` : ""}${m.costo ? ` · ${dinero(m.costo)}` : ""}${m.evidencias.map(urlSegura).filter(Boolean).map((u, i) => ` · <a href="${esc(u)}" target="_blank" rel="noopener">Evidencia ${i + 1}</a>`).join("")}</span></li>`).join("")}</ul>` : "<p class='nota'>Aún no hay mantenimientos.</p>"}
`;
  const cuerpo = `
    <a class="volver" href="#/unidades">‹ Unidades</a>
    <section class="tarjeta">
      <div class="bloque-titulo"><h2>${esc(nombreUnidad(sel))}</h2><button class="boton-linea" data-accion="uni-editar" aria-label="Editar datos de la unidad">${icono("editar")} Editar</button></div>
      <div class="datos-unidad">
        <div><span class="nota">Vehículo</span><strong>${esc(`${sel.marca || ""} ${sel.modelo || ""} ${sel.anio || ""}`.trim() || "—")}</strong></div>
        <div><span class="nota">Capacidad</span><strong>${esc(sel.capacidad)} asientos</strong></div>
        <div><span class="nota">Estado</span>${punto(ESTADOS_UNIDAD[sel.estado] || sel.estado)}</div>
        <div><span class="nota">Salidas</span><strong>${sel.asignable ? "Se puede asignar" : "No se puede asignar"}</strong></div>
      </div>
      ${sel.asignable ? "" : "<p class='error'>No se puede asignar: está en taller, de baja o con documentos vencidos.</p>"}
    </section>
    <div class="dos-cards">
      <section class="tarjeta"><div class="bloque-titulo"><h2>Documentos</h2><button class="boton-linea" data-accion="uni-modal-doc">${icono("mas")} Agregar documento</button></div>${documentos}</section>
      <section class="tarjeta"><div class="bloque-titulo"><h2>Mantenimientos</h2><button class="boton-linea" data-accion="uni-modal-mant">${icono("mas")} Agregar mantenimiento</button></div>${mantenimientos}</section>
    </div>
    ${formularioUnidad()}
    ${un.modal === "doc" ? modalDocumento() : un.modal === "mant" ? modalMantenimiento() : ""}`;
  return shell(nombreUnidad(sel), "/unidades", cuerpo);
}

export async function cargarUnidades() {
  try {
    estado.unidades = await FB.listarUnidades();
  } catch {
    estado.aviso = "No se pudieron cargar las unidades.";
  }
}

export function cargarDetalleUnidad(id) {
  estado.unidad.detalle = null;
  FB.detalleUnidad(id)
    .then((d) => { if (estado.unidad.seleccion === id) estado.unidad.detalle = d; })
    .catch(() => { estado.aviso = "No se pudo cargar la unidad."; })
    .finally(pintar);
}
