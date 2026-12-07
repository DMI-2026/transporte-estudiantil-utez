import { FB } from "../firebase.js";
import { urlSegura } from "../seguro.js";
import { estado } from "../estado.js";
import { paginar } from "../paginador.js";
import { shell } from "../layout.js";
import { pintar } from "../render.js";
import { dinero, encabezado, esc, punto } from "../util.js";

export const DOCS_UNIDAD = { tarjetaCirculacion: "Tarjeta de circulación", refrendo: "Refrendo", seguro: "Seguro", verificacion: "Verificación vehicular", permiso: "Permiso de transporte" };

export const ESTADOS_UNIDAD = { activa: "Activa", enTaller: "En taller", baja: "Baja" };

export function nombreUnidad(u) {
  return `${u.numeroEconomico || "—"} · ${u.placas || ""}`.trim();
}

export function paginaUnidades() {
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
  const pag = paginar("unidades", estado.unidades);
  const cuerpo = `
    ${encabezado("Unidades", "Placas, capacidad, documentos con vencimiento y mantenimientos.", `<button class="boton" data-accion="uni-nueva">+ Nueva unidad</button>`)}
    <div class="dos">
      <section class="tarjeta tabla-caja"><table>
        <thead><tr><th>Unidad</th><th>Capacidad</th><th>Estado</th><th>Documentos</th></tr></thead>
        <tbody>${pag.filas.map((u) => `<tr class="fila" data-accion="uni-sel" data-id="${esc(u.id)}"><td>${esc(nombreUnidad(u))}</td><td>${esc(u.capacidad)}</td><td>${punto(ESTADOS_UNIDAD[u.estado] || u.estado)}</td><td>${u.vencimientos?.vencidos?.length ? `<span class="error">Vencido: ${u.vencimientos.vencidos.map((t) => DOCS_UNIDAD[t] || t).join(", ")}</span>` : u.vencimientos?.porVencer?.length ? `Vence pronto: ${u.vencimientos.porVencer.map((t) => DOCS_UNIDAD[t] || t).join(", ")}` : "Al día"}</td></tr>`).join("") || `<tr><td colspan="4">Aún no hay unidades.</td></tr>`}</tbody>
      </table>${pag.pie}</section>
      <aside class="lateral">${formulario}${detalle}</aside>
    </div>
    <p class="nota">Una unidad en taller, de baja o con documentos vencidos no se puede asignar a una salida. Se avisa al administrador 30 días antes de cada vencimiento.</p>`;
  return shell("Unidades", "/unidades", cuerpo);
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
