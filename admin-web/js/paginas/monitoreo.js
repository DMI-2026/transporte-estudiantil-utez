import { FB } from "../firebase.js";
import { ESTADOS_MAPA, estadoEnMapa, sumarKpis, trazoDeRuta } from "../monitoreo.js";
import { manejar } from "../acciones.js";
import { estado } from "../estado.js";
import { paginar } from "../paginador.js";
import { shell } from "../layout.js";
import { pintar } from "../render.js";
import { celdaPersona, dinero, encabezado, esc, ficha, hora, icono, kpi, modal, parseRuta, porcentaje, punto } from "../util.js";

/**
 * Orden de la lista: primero lo que está pasando (en curso, con problema o sin señal),
 * luego lo que aún no sale (la más próxima primero) y al final lo ya terminado, de la
 * más reciente a la más antigua.
 */
export function compararSalidas(a, b) {
  const grupo = (s) => (s.mapa === "finalizada" ? 2 : s.mapa === "programada" ? 1 : 0);
  const hora = (s) => s.fecha?.getTime() ?? 0;
  const g = grupo(a) - grupo(b);
  if (g !== 0) return g;
  return grupo(a) === 1 ? hora(a) - hora(b) : hora(b) - hora(a);
}

export function salidasMonitoreo() {
  const m = estado.monitoreo;
  const ahora = Date.now();
  const nombreRuta = Object.fromEntries(estado.rutas.map((r) => [r.id, r.nombre]));
  const nombreOperador = Object.fromEntries(estado.operadores.map((o) => [o.uid, o.nombre]));
  return m.salidas
    .filter((s) => m.ruta === "todas" || s.rutaId === m.ruta)
    .filter((s) => m.operador === "todos" || s.operadorId === m.operador)
    .map((s) => ({ ...s, mapa: estadoEnMapa(s, ahora), ruta: nombreRuta[s.rutaId] || "Ruta", operador: nombreOperador[s.operadorId] || "—" }))
    .sort(compararSalidas);
}

export function paginaMonitoreo() {
  const m = estado.monitoreo;
  const lista = salidasMonitoreo();
  const cuenta = (k) => lista.filter((s) => s.mapa === k).length;
  const sel = lista.find((s) => s.id === m.seleccion);
  const k = sumarKpis(m.kpis);
  const rutaSel = sel ? estado.rutas.find((r) => r.id === sel.rutaId) : null;
  const nParadas = rutaSel ? rutaSel.paradas.length : 0;
  const paradaTexto = !sel || !nParadas ? "—" : sel.estado === "programada" ? "Aún no sale" : `${Math.min(sel.paradaActual + 1, nParadas)} de ${nParadas} · ${esc(rutaSel.paradas[Math.min(sel.paradaActual, nParadas - 1)]?.nombre || "")}`;
  const conteoPasajeros = (e) => (m.detalle ? m.detalle.pasajeros.filter((p) => p.estado === e).length : 0);
  const detalle = !sel
    ? `<p class="nota">Elige una ruta arriba, o toca una salida en el mapa o en la lista, para ver su trazo, sus paradas y dónde va la unidad.</p>`
    : `<div class="lista-avisos-cab" style="padding:0 0 8px"><h2>${esc(sel.ruta)} · ${esc(hora(sel.fecha))}</h2>${punto(ESTADOS_MAPA[sel.mapa].texto)}</div>
       ${ficha([
         ["Operador", esc(sel.operador)],
         ["Unidad", esc(sel.unidad || "—")],
         ["Ocupación", `${sel.total - sel.disponibles} de ${sel.total} asientos`],
         ["Parada", paradaTexto],
         ["Programada", esc(hora(sel.fecha))],
         ["Inició", esc(hora(sel.iniciadaEn))],
         ["Última ubicación", `${esc(hora(sel.ubicacionEn))}${sel.velocidad !== null ? ` · ${Math.round(sel.velocidad)} km/h` : ""}`],
         ["Terminó", esc(hora(sel.finalizadaEn))],
       ])}
       ${sel.avisoRetraso ? `<p class="error">${esc(sel.avisoRetraso.texto)}</p>` : ""}
       ${!m.detalle ? `<p class="nota">Cargando pasajeros…</p>` : `
         <h3>Pasajeros</h3>
         <div class="resumen-chips">${[["abordada", "Abordaron"], ["reservada", "Por abordar"], ["noShow", "No se presentaron"], ["pendientePago", "Sin pagar"], ["cancelada", "Canceladas"]].filter(([e]) => conteoPasajeros(e)).map(([e, t]) => `<span class="chip">${t} · ${conteoPasajeros(e)}</span>`).join("") || "<span class='nota'>Sin reservas.</span>"}</div>
         ${m.detalle.pasajeros.length ? `<button class="boton-linea boton-ancho" data-accion="mon-pasajeros">${icono("user")} Ver pasajeros (${m.detalle.pasajeros.length})</button>` : ""}
         <h3>Alertas</h3>
         ${m.detalle.alertas.length ? `<ul class="lista-simple">${m.detalle.alertas.map((a) => `<li><strong>${esc(a.tipo)}</strong> · ${esc(a.estado)}${a.motivo ? `<br><span class="nota">${esc(a.motivo)}</span>` : ""}</li>`).join("")}</ul>` : "<p class='nota'>Sin alertas.</p>"}`}`;
  const ESTADO_PASAJERO = { abordada: ["Abordó", "aprobada"], reservada: ["Por abordar", "pendiente"], noShow: ["No se presentó", "rechazada"], pendientePago: ["Sin pagar", "limitado"], cancelada: ["Cancelada", "cancelada"] };
  const modalPasajeros = sel && m.modalPasajeros && m.detalle
    ? modal(`Pasajeros · ${sel.ruta} · ${hora(sel.fecha)}`, `
        <div class="resumen-chips">${["abordada", "reservada", "noShow", "pendientePago", "cancelada"].filter(conteoPasajeros).map((e) => `<span class="chip">${ESTADO_PASAJERO[e][0]} · ${conteoPasajeros(e)}</span>`).join("")}</div>
        <table class="tabla-modal"><thead><tr><th>Pasajero</th><th>Estado</th></tr></thead><tbody>
          ${m.detalle.pasajeros.map((p) => { const [texto, clase] = ESTADO_PASAJERO[p.estado] || [p.estado, "limitado"]; return `<tr><td>${celdaPersona(p.nombre)}</td><td><span class="estado ${clase}"><i class="punto ${clase}"></i>${esc(texto)}</span></td></tr>`; }).join("")}
        </tbody></table>
        <div class="modal-pie"><button type="button" class="boton-linea" data-accion="mon-pasajeros-cerrar">Cerrar</button></div>`, "mon-pasajeros-cerrar")
    : "";
  const pag = paginar("monitoreo", lista);
  const cuerpo = `
    ${encabezado("Monitoreo de viajes", "Salidas de hoy en vivo y KPIs de operación.")}
    <div class="cabecera-monitoreo">
    <div class="herramientas filtros-monitoreo">
      <select class="campo" data-filtro="mon-ruta"><option value="todas">Todas las rutas</option>${estado.rutas.map((r) => `<option value="${esc(r.id)}" ${m.ruta === r.id ? "selected" : ""}>${esc(r.nombre)}</option>`).join("")}</select>
      <select class="campo" data-filtro="mon-operador"><option value="todos">Todos los operadores</option>${estado.operadores.map((o) => `<option value="${esc(o.uid)}" ${m.operador === o.uid ? "selected" : ""}>${esc(o.nombre)}</option>`).join("")}</select>
    </div>
    <section class="kpis compactos">
      ${["enCurso", "programada", "problema", "sinSenal"].map((e) => kpi(null, "bus", ESTADOS_MAPA[e].texto, cuenta(e), "", ESTADOS_MAPA[e].color)).join("")}
    </section>
    </div>
    <div class="dos dos-monitoreo">
      <section class="tarjeta"><div id="lugar-mapa" style="height:420px"></div></section>
      <aside class="lateral"><section class="tarjeta detalle-mon">${detalle}</section></aside>
    </div>
    <div class="tarjeta tabla-caja" style="margin-top:16px"><table>
      <thead><tr><th>Hora / ruta</th><th>Operador</th><th>Ocupación</th><th>Estado</th></tr></thead>
      <tbody>${pag.filas.map((s) => `<tr class="fila" data-accion="mon-sel" data-id="${esc(s.id)}"><td>${esc(hora(s.fecha))} · ${esc(s.ruta)}</td><td>${esc(s.operador)}</td><td>${s.total - s.disponibles} / ${s.total}</td><td>${punto(ESTADOS_MAPA[s.mapa].texto)}</td></tr>`).join("") || `<tr><td colspan="4">No hay salidas hoy.</td></tr>`}</tbody>
    </table></div>
    ${pag.pie}
    <div class="bloque-titulo" style="margin-top:24px"><h2>KPIs</h2>
      <span><select class="campo" data-filtro="mon-dias">${[7, 30, 90].map((d) => `<option value="${d}" ${m.dias === d ? "selected" : ""}>Últimos ${d} días</option>`).join("")}</select>
      <button class="boton-linea" data-accion="mon-recalcular" ${estado.procesando ? "disabled" : ""}>Calcular hoy</button></span></div>
    <section class="kpis">
      ${kpi(null, "check", "Puntualidad", porcentaje(k.puntualidad), "Inició a más tardar 5 min después de lo programado")}
      ${kpi(null, "user", "Ocupación", porcentaje(k.ocupacion), `${k.abordados} pasajeros abordaron`)}
      ${kpi(null, "alerta", "No presentados", porcentaje(k.noShow), "De las reservas pagadas")}
      ${kpi(null, "dinero", "Ingresos", dinero(k.cobrado), `Operadores ${dinero(k.paraOperadores)} · Comisión ${dinero(k.comision)}`)}
    </section>
    <p class="nota">${k.dias ? `${k.dias} días calculados.` : "Aún no hay KPIs calculados: se generan cada noche o con \"Calcular hoy\"."}</p>`;
  return shell("Monitoreo", "/monitoreo", cuerpo + modalPasajeros);
}

/** El mapa vive fuera del HTML que se repinta y se vuelve a colocar. */
let cargaLeaflet = null;

/** Descarga Leaflet una sola vez, aunque se pida varias veces mientras baja. */
function cargarLeaflet() {
  if (window.L) return Promise.resolve();
  cargaLeaflet ||= new Promise((listo, falla) => {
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
  }).catch(() => {
    cargaLeaflet = null;
    estado.aviso = "No se pudo cargar el mapa.";
  });
  return cargaLeaflet;
}

export async function montarMapa() {
  const lugar = document.getElementById("lugar-mapa");
  if (!lugar) return;
  const m = estado.monitoreo;
  await cargarLeaflet();
  if (!window.L) return;
  // Mientras se esperaba la descarga pudo repintarse la página y quitarse el mapa.
  if (!document.getElementById("lugar-mapa")) return;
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
  const L = window.L;
  const lista = salidasMonitoreo();
  const seleccionada = lista.find((s) => s.id === m.seleccion);
  const rutaResaltada = estado.rutas.find((r) => r.id === (m.ruta !== "todas" ? m.ruta : seleccionada?.rutaId));
  const limites = [];

  // Trazos: la ruta elegida (o la de la salida seleccionada) resaltada con sus paradas; sin elegir, todas en gris.
  for (const ruta of estado.rutas) {
    const trazo = trazoDeRuta(ruta);
    if (trazo.length < 2) continue;
    if (rutaResaltada && ruta.id !== rutaResaltada.id) continue;
    if (!rutaResaltada) {
      L.polyline(trazo, { color: "#9aa8b2", weight: 3, opacity: 0.55 }).bindTooltip(ruta.nombre).addTo(m.capa);
      continue;
    }
    L.polyline(trazo, { color: "#007a62", weight: 5, opacity: 0.85 }).addTo(m.capa);
    trazo.forEach((punto) => limites.push(punto));
    const actual = seleccionada && seleccionada.rutaId === ruta.id ? seleccionada.paradaActual : -1;
    ruta.paradas.forEach((parada, i) => {
      if (parada.lat === "" || parada.lng === "") return;
      const visitada = actual >= i;
      const icono = L.divIcon({
        className: "",
        html: `<span class="parada-mapa ${visitada ? "visitada" : ""} ${i === actual ? "actual" : ""}">${i + 1}</span>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });
      L.marker([Number(parada.lat), Number(parada.lng)], { icon: icono, zIndexOffset: 200 })
        .bindTooltip(`${i + 1}. ${parada.nombre}`)
        .addTo(m.capa);
    });
  }

  // Unidades: donde van las que están en curso y, en su primera parada, las que aún no salen.
  for (const s of lista) {
    let posicion = s.ubicacion ? [s.ubicacion.lat, s.ubicacion.lng] : null;
    if (!posicion && s.estado === "programada") {
      const primera = estado.rutas.find((r) => r.id === s.rutaId)?.paradas.find((p) => p.lat !== "" && p.lng !== "");
      if (primera) posicion = [Number(primera.lat), Number(primera.lng)];
    }
    if (!posicion || s.mapa === "finalizada") continue;
    const marca = L.circleMarker(posicion, {
      radius: s.id === m.seleccion ? 12 : 9,
      color: "#fff",
      weight: 2,
      fillColor: ESTADOS_MAPA[s.mapa].color,
      fillOpacity: 0.95,
    });
    marca.bindTooltip(`${s.ruta} · ${hora(s.fecha)} · ${ESTADOS_MAPA[s.mapa].texto}`);
    marca.on("click", () => manejar("mon-sel", { id: s.id }));
    marca.addTo(m.capa);
    marca.bringToFront();
    if (s.id === m.seleccion) limites.push(posicion);
  }

  // Solo se reencuadra cuando cambia la ruta o la salida elegidas, no en cada actualización en vivo.
  const clave = `${m.ruta}|${m.seleccion}`;
  if (clave !== m.vistaClave) {
    m.vistaClave = clave;
    if (limites.length) m.mapa.fitBounds(limites, { padding: [40, 40], maxZoom: 15 });
    else m.mapa.setView([18.85, -99.2], 12);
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
