import { FB } from "../firebase.js";
import { ESTADOS_MAPA, estadoEnMapa, sumarKpis } from "../monitoreo.js";
import { manejar } from "../acciones.js";
import { estado } from "../estado.js";
import { paginar } from "../paginador.js";
import { shell } from "../layout.js";
import { pintar } from "../render.js";
import { dinero, encabezado, esc, hora, parseRuta, porcentaje, punto } from "../util.js";

export function salidasMonitoreo() {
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

export function paginaMonitoreo() {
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
  const pag = paginar("monitoreo", lista);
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
      <tbody>${pag.filas.map((s) => `<tr class="fila" data-accion="mon-sel" data-id="${esc(s.id)}"><td>${esc(hora(s.fecha))} · ${esc(s.ruta)}</td><td>${esc(s.operador)}</td><td>${s.total - s.disponibles} / ${s.total}</td><td>${punto(ESTADOS_MAPA[s.mapa].texto)}</td></tr>`).join("") || `<tr><td colspan="4">No hay salidas hoy.</td></tr>`}</tbody>
    </table></div>
    ${pag.pie}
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
  return shell("Monitoreo", "/monitoreo", cuerpo);
}

/** El mapa vive fuera del HTML que se repinta y se vuelve a colocar. */
export async function montarMapa() {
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

export async function cargarMonitoreo() {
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
