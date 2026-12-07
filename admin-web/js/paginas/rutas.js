import { FB } from "../firebase.js";
import { estado } from "../estado.js";
import { paginar } from "../paginador.js";
import { shell } from "../layout.js";
import { encabezado, esc, icono, salidasDeHoy } from "../util.js";

const PIN = `<svg class="pin" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.6"/></svg>`;

/** Paradas en orden sobre una línea, con un pin de mapa en cada una. */
export function listaParadas(ruta) {
  if (!ruta.paradas.length) return `<p class="nota">Esta ruta aún no tiene paradas.</p>`;
  return `<ol class="trazo-paradas">${ruta.paradas.map((parada, i) => `<li title="${esc(parada.lat)}, ${esc(parada.lng)}">${PIN}<strong>${esc(parada.nombre)}</strong><small>Parada ${i + 1}</small></li>`).join("")}</ol>`;
}

export function paginaRutas() {
  const f = estado.filtros.rutas;
  const lista = estado.rutas.filter((ruta) => ruta.nombre.toLowerCase().includes(f.texto.toLowerCase()));
  const seleccion = estado.rutas.find((ruta) => ruta.id === f.seleccion) || lista[0];
  const salidasHoy = (id) => salidasDeHoy().filter((salida) => salida.rutaId === id).length;
  const pag = paginar("rutas", lista);
  const cuerpo = `
    ${encabezado("Rutas y paradas", "Catálogo que ven los estudiantes al reservar.", `<a class="boton" href="#/rutas/nueva">+ Crear ruta</a>`)}
    ${seleccion ? `<section class="tarjeta">
      <div class="bloque-titulo"><h2>${esc(seleccion.nombre)}</h2><span>${seleccion.paradas.length} paradas</span></div>
      ${seleccion.descripcion ? `<p class="nota" style="margin-bottom:8px">${esc(seleccion.descripcion)}</p>` : ""}
      ${listaParadas(seleccion)}
    </section>` : ""}
    <div class="herramientas" style="margin-top:16px">
      <label class="buscar">Buscar <input id="busca-ruta" data-filtro="rutas" placeholder="Nombre" value="${esc(f.texto)}"></label>
    </div>
    ${estado.catalogoCargando ? "<p class='nota'>Cargando rutas…</p>" : ""}
    <div class="rutas-grid">
      ${pag.filas.map((ruta) => `<article class="tarjeta ruta-card ${seleccion && seleccion.id === ruta.id ? "activa" : ""}" data-accion="ver-ruta" data-id="${esc(ruta.id)}" role="button" tabindex="0" aria-label="Ver paradas de ${esc(ruta.nombre)}">
        <span class="aviso-ico">${PIN}</span>
        <div class="aviso-txt">
          <strong>${esc(ruta.nombre)}</strong>
          <small>${ruta.paradas.length} paradas · ${salidasHoy(ruta.id)} salidas hoy · ${esc(ruta.estado)}</small>
        </div>
        <a class="boton-icono" href="#/rutas/${esc(ruta.id)}" data-accion="ir" data-href="#/rutas/${esc(ruta.id)}" title="Editar ruta" aria-label="Editar ${esc(ruta.nombre)}">${icono("editar")}</a>
      </article>`).join("") || (estado.catalogoCargando ? "" : "<p>No hay rutas. Crea la primera.</p>")}
    </div>
    ${pag.pie}
    <p class="nota">${estado.rutas.filter((r) => r.estado === "Activa").length} rutas activas · ${estado.rutas.filter((r) => r.estado !== "Activa").length} inactivas</p>`;
  return shell("Rutas y paradas", "/rutas", cuerpo);
}

export function borradorDesde(id) {
  if (estado.borradorRuta && estado.borradorRuta.id === id) return estado.borradorRuta;
  if (id === "nueva") {
    estado.borradorRuta = { id: "nueva", nombre: "", activa: true, descripcion: "", rutaInversaId: "", paradas: [{ nombre: "", lat: "", lng: "" }, { nombre: "", lat: "", lng: "" }], eliminadas: [], error: "" };
  } else {
    const ruta = estado.rutas.find((item) => item.id === id);
    estado.borradorRuta = ruta
      ? { id: ruta.id, nombre: ruta.nombre, activa: ruta.estado === "Activa", descripcion: ruta.descripcion, rutaInversaId: ruta.rutaInversaId || "", paradas: ruta.paradas.map((p) => ({ id: p.id, nombre: p.nombre, lat: String(p.lat), lng: String(p.lng) })), eliminadas: [], error: "" }
      : null;
  }
  return estado.borradorRuta;
}

export function paginaEditarRuta(id) {
  const borrador = borradorDesde(id);
  if (!borrador) return shell("Rutas y paradas", "/rutas", estado.catalogoCargando ? "<p>Cargando ruta…</p>" : "<p>No está esa ruta.</p>");
  const titulo = id === "nueva" ? "Crear ruta" : `Editar ruta ${esc(borrador.nombre)}`;
  const cuerpo = `
    <a class="volver" href="#/rutas">‹ Rutas y paradas</a>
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
          <div class="grupo-campo"><label for="ruta-inversa">Ruta inversa</label>
            <select id="ruta-inversa"><option value="">Ninguna</option>${estado.rutas.filter((r) => r.id !== borrador.id).map((r) => `<option value="${esc(r.id)}" ${r.id === borrador.rutaInversaId ? "selected" : ""}>${esc(r.nombre)}</option>`).join("")}</select>
            <p class="nota">Al terminar una salida de esta ruta se programa sola la de la ruta inversa, 15 minutos después y entre 6:00 y 21:00, con la misma unidad y operador si están libres.</p></div>
        </section>
        <section class="tarjeta" style="margin-top:12px">
          <div class="bloque-titulo"><h2>Paradas ordenadas</h2><span>${borrador.paradas.length} paradas</span></div>
          <p class="nota">Nombre, latitud y longitud de cada parada, en el orden del recorrido.</p>
          ${borrador.paradas.map((parada, i) => `<div class="parada"><span class="indice">${i + 1}</span><input class="campo" data-parada="${i}" value="${esc(parada.nombre)}" placeholder="Nombre" aria-label="Nombre de la parada ${i + 1}"><input class="campo" data-lat="${i}" value="${esc(parada.lat)}" placeholder="Latitud" inputmode="decimal" aria-label="Latitud de la parada ${i + 1}"><input class="campo" data-lng="${i}" value="${esc(parada.lng)}" placeholder="Longitud" inputmode="decimal" aria-label="Longitud de la parada ${i + 1}"><span class="acciones-parada"><button class="icono-btn" data-accion="mover-parada" data-indice="${i}" data-dir="-1" aria-label="Subir parada">↑</button><button class="icono-btn" data-accion="mover-parada" data-indice="${i}" data-dir="1" aria-label="Bajar parada">↓</button><button class="icono-btn peligro" data-accion="quitar-parada" data-indice="${i}" aria-label="Quitar parada ${i + 1}" title="Quitar parada">${icono("basura")}</button></span></div>`).join("")}
          <button class="boton-linea boton-ancho" data-accion="agregar-parada">Agregar parada</button>
        </section>
      </div>
      <aside class="lateral">
        <section class="tarjeta"><h2>Resumen</h2><p><strong>${esc(borrador.nombre || "Sin nombre")}</strong></p><p class="nota">${borrador.paradas.length} paradas · ${borrador.activa ? "Activa" : "Inactiva"}</p></section>
        <div class="aviso ambar"><strong>Revisa antes de guardar.</strong><br>Se requieren al menos 2 paradas distintas, sin nombres vacíos ni duplicados, con coordenadas válidas.</div>
        ${borrador.error ? `<p class="error" role="alert">${esc(borrador.error)}</p>` : ""}
        <p class="nota">Los cambios se aplicarán a futuras salidas. Las paradas quitadas se desactivan para no romper reservas existentes.</p>
        <button class="boton boton-ancho" data-accion="guardar-ruta" ${estado.procesando ? "disabled" : ""}>Guardar cambios</button>
        ${id === "nueva" ? "" : `<button class="boton-linea boton-ancho" data-accion="ruta-regreso">Crear ruta de regreso</button>`}
        <a class="boton-linea boton-ancho" href="#/rutas" data-accion="descartar-ruta">Descartar cambios</a>
      </aside>
    </div>`;
  return shell(titulo.replace(/&amp;|&lt;|&gt;|&quot;/g, (m) => ({ "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"' }[m])), "/rutas", cuerpo);
}

/** "A → B" pasa a "B → A"; si el nombre no tiene flecha, "Regreso: nombre". */
export function nombreDeRegreso(nombre) {
  const partes = String(nombre).split(/\s*(?:→|->)\s*/).filter(Boolean);
  return partes.length === 2 ? `${partes[1]} → ${partes[0]}` : `Regreso: ${nombre}`;
}

/** Borrador de una ruta nueva con las mismas paradas en orden inverso. */
export function borradorDeRegreso(origen) {
  return {
    id: "nueva",
    nombre: nombreDeRegreso(origen.nombre),
    activa: origen.activa,
    descripcion: `Regreso de ${origen.nombre}.`,
    rutaInversaId: origen.id,
    paradas: [...origen.paradas].reverse().map((p) => ({ nombre: p.nombre, lat: p.lat, lng: p.lng })),
    eliminadas: [],
    error: "",
  };
}

export function leerBorradorRuta() {
  const borrador = estado.borradorRuta;
  if (!borrador) return;
  const nombre = document.getElementById("ruta-nombre");
  const estadoRuta = document.getElementById("ruta-estado");
  const desc = document.getElementById("ruta-desc");
  const inversa = document.getElementById("ruta-inversa");
  if (!nombre) return;
  if (inversa) borrador.rutaInversaId = inversa.value;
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

export function errorDeRuta(b) {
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

export function aplicarCatalogo(c) {
  const nombreRuta = Object.fromEntries(c.rutas.map((r) => [r.id, r.nombre]));
  const nombreOperador = Object.fromEntries(c.operadores.map((o) => [o.uid, o.nombre]));
  const dos = (n) => String(n).padStart(2, "0");
  const textos = { programada: "Programada", enCurso: "En curso", finalizada: "Finalizada", cancelada: "Cancelada" };
  estado.operadores = c.operadores;
  estado.rutas = c.rutas.map((r) => ({ id: r.id, nombre: r.nombre, descripcion: r.descripcion, rutaInversaId: r.rutaInversaId || "", estado: r.activa ? "Activa" : "Inactiva", polyline: r.polyline || "", paradas: r.paradas }));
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
      regresoAuto: s.regresoAuto || null,
    }));
}

export async function cargarCatalogo() {
  estado.catalogoCargando = true;
  try {
    aplicarCatalogo(await FB.cargarCatalogo());
  } catch {
    estado.aviso = "No se pudo cargar el catálogo.";
  }
  estado.catalogoCargando = false;
}
