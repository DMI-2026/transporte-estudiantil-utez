import { estado } from "../estado.js";
import { shell } from "../layout.js";
import { nombreUnidad } from "./unidades.js";
import { encabezado, esc, hoyISO, punto } from "../util.js";

export function paginaSalidas() {
  const f = estado.filtros.salidas;
  const estados = ["Programada", "En curso", "Finalizada", "Cancelada"];
  const delDia = estado.salidas.filter((s) => s.fecha === f.fecha);
  const conteos = { todas: delDia.length, ...Object.fromEntries(estados.map((e) => [e, delDia.filter((s) => s.estado === e).length])) };
  const lista = delDia.filter((salida) => {
    const tab = f.tab === "todas" || salida.estado === f.tab;
    const ruta = f.ruta === "todas" || salida.rutaId === f.ruta;
    const texto = `${salida.ruta} ${salida.operador}`.toLowerCase().includes(f.texto.toLowerCase());
    return tab && ruta && texto;
  });
  const seleccion = estado.salidas.find((s) => s.id === f.seleccion);
  const etiquetas = { todas: "Todas", Programada: "Programadas", "En curso": "En curso", Finalizada: "Finalizadas", Cancelada: "Canceladas" };
  const tabs = ["todas", ...estados].map((tab) => `<button class="chip ${f.tab === tab ? "activa" : ""}" data-accion="tab-salida" data-tab="${tab}">${etiquetas[tab]} · ${conteos[tab]}</button>`).join("");
  const cuerpoTabla = estado.catalogoCargando
    ? `<p class="nota">Cargando salidas…</p><table><tbody>${Array.from({ length: 6 }, () => `<tr class="fila-esqueleto"><td colspan="5"><div class="esqueleto"></div></td></tr>`).join("")}</tbody></table>`
    : `<table><thead><tr><th>Horario</th><th>Ruta</th><th>Operador</th><th>Reservas</th><th>Estado</th></tr></thead>
      <tbody>${lista.map((salida) => `<tr class="fila ${f.seleccion === salida.id ? "sel" : ""}" data-accion="sel-salida" data-id="${esc(salida.id)}"><td>${esc(salida.hora)}</td><td>${esc(salida.ruta)}</td><td>${esc(salida.operador)}</td><td>${salida.reservados} / ${salida.capacidad}</td><td>${punto(salida.estado)}</td></tr>`).join("") || `<tr><td colspan="5">No hay salidas con esos filtros.</td></tr>`}</tbody></table>`;
  const detalle = !estado.catalogoCargando && seleccion ? `<section class="tarjeta"><div class="bloque-titulo"><h2>${esc(seleccion.ruta)} · ${esc(seleccion.hora)}</h2><span>${punto(seleccion.estado)}</span></div>
      <p class="nota">${seleccion.reservados} lugares reservados de ${seleccion.capacidad}; ${seleccion.capacidad - seleccion.reservados} disponibles. Operador: ${esc(seleccion.operador)}.</p>
      ${seleccion.estado === "Programada" ? `<a class="boton-linea" href="#/salidas/editar/${esc(seleccion.id)}">Editar salida</a> <button class="boton-rojo" data-accion="cancelar-salida" data-id="${esc(seleccion.id)}" ${estado.procesando ? "disabled" : ""}>Cancelar salida</button>` : ""}</section>` : "";
  const cuerpo = `
    ${encabezado("Salidas", "Programa horarios, cupo y operador de cada salida.", `<a class="boton" href="#/salidas/nueva">+ Crear salida</a>`)}
    <div class="pastillas">${tabs}</div>
    <div class="herramientas">
      <label class="buscar">Buscar <input id="busca-salida" data-filtro="salidas" placeholder="Ruta u operador" value="${esc(f.texto)}"></label>
      <input class="campo" type="date" id="filtro-fecha" data-filtro="sal-fecha" value="${esc(f.fecha)}" aria-label="Fecha">
      <select class="campo" data-filtro="sal-ruta"><option value="todas">Todas las rutas</option>${estado.rutas.map((ruta) => `<option value="${esc(ruta.id)}" ${f.ruta === ruta.id ? "selected" : ""}>${esc(ruta.nombre)}</option>`).join("")}</select>
    </div>
    <div class="tarjeta tabla-caja">${cuerpoTabla}</div>
    <p class="pie-tabla"><span>${estado.catalogoCargando ? "Consultando…" : `${lista.length} registros`}</span></p>
    ${detalle}`;
  return shell("Transporte Exclusivo Estudiantil / Salidas", "/salidas", cuerpo);
}

export function borradorSalida(id) {
  const clave = id || "nueva";
  if (estado.borradorSalida && estado.borradorSalida.clave === clave) return estado.borradorSalida;
  if (!id) {
    estado.borradorSalida = { clave, id: "", rutaId: "", fecha: hoyISO(), hora: "07:00", operadorId: "", capacidad: "16", unidadId: "" };
    return estado.borradorSalida;
  }
  const s = estado.salidas.find((item) => item.id === id);
  estado.borradorSalida = s
    ? { clave, id, rutaId: s.rutaId, fecha: s.fecha, hora: s.hora, operadorId: s.operadorId, capacidad: String(s.capacidad), reservados: s.reservados, estado: s.estado, unidadId: s.unidadId || "" }
    : null;
  return estado.borradorSalida;
}

export function errorDeSalida(b) {
  const capacidad = Number(b.capacidad);
  if (!estado.rutas.some((r) => r.id === b.rutaId)) return "Elige una ruta.";
  if (!b.fecha || !b.hora) return "Indica fecha y hora de salida.";
  if (!estado.operadores.some((o) => o.uid === b.operadorId && o.aprobada)) return "Elige un operador con cuenta aprobada.";
  if (!Number.isInteger(capacidad) || capacidad < 1) return "El cupo debe ser un número entero de 1 o más.";
  if (b.reservados > capacidad) return `Ya hay ${b.reservados} lugares reservados; el cupo no puede ser menor.`;
  const unidad = estado.unidades.find((u) => u.id === b.unidadId);
  if (b.unidadId && (!unidad || !unidad.asignable)) return "Esa unidad no se puede asignar (taller, baja o documentos vencidos).";
  if (unidad && capacidad > Number(unidad.capacidad)) return `La unidad tiene ${unidad.capacidad} asientos; el cupo no puede ser mayor.`;
  return "";
}

export function paginaCrearSalida(id) {
  const b = borradorSalida(id);
  if (!b) return shell("Salidas", "/salidas", estado.catalogoCargando ? "<p>Cargando salida…</p>" : "<p>No está esa salida.</p>");
  if (id && b.estado !== "Programada") return shell("Salidas", "/salidas", `<p>Solo se editan salidas programadas.</p><a class="boton-linea" href="#/salidas">Volver</a>`);
  const error = errorDeSalida(b);
  const ruta = estado.rutas.find((item) => item.id === b.rutaId);
  const operador = estado.operadores.find((o) => o.uid === b.operadorId);
  const cuerpo = `
    <p class="sub"><a href="#/salidas">Salidas</a> / ${id ? "Edita una salida programada." : "Programa una nueva salida."}</p>
    ${encabezado(id ? "Editar salida" : "Crear salida", "")}
    <div class="rejilla">
      <div>
        <section class="tarjeta">
          <h2>Trayecto y horario</h2>
          <div class="grupo-campo"><label>Ruta *</label><select id="sal-ruta"><option value="">Elige una ruta</option>${estado.rutas.filter((r) => r.estado === "Activa" || r.id === b.rutaId).map((item) => `<option value="${esc(item.id)}" ${item.id === b.rutaId ? "selected" : ""}>${esc(item.nombre)}</option>`).join("")}</select></div>
          <div class="fila-form">
            <div class="grupo-campo"><label>Fecha *</label><input id="sal-fecha" type="date" value="${esc(b.fecha)}"></div>
            <div class="grupo-campo"><label>Hora de salida *</label><input id="sal-hora" type="time" value="${esc(b.hora)}"></div>
          </div>
        </section>
        <section class="tarjeta" style="margin-top:12px">
          <h2>Asignación operativa</h2>
          <div class="grupo-campo"><label>Operador aprobado *</label><select id="sal-operador"><option value="">Elige un operador</option>${estado.operadores.filter((o) => o.aprobada).map((o) => `<option value="${esc(o.uid)}" ${o.uid === b.operadorId ? "selected" : ""}>${esc(o.nombre)}</option>`).join("")}</select></div>
          <div class="grupo-campo"><label>Unidad</label><select id="sal-unidad"><option value="">Sin unidad</option>${estado.unidades.filter((u) => u.asignable || u.id === b.unidadId).map((u) => `<option value="${esc(u.id)}" ${u.id === b.unidadId ? "selected" : ""}>${esc(nombreUnidad(u))} · ${esc(u.capacidad)} asientos</option>`).join("")}</select></div>
          <div class="grupo-campo"><label>Cupo (asientos) *</label><input id="sal-capacidad" class="${error.startsWith("El cupo") || error.startsWith("Ya hay") ? "campo-error" : ""}" inputmode="numeric" value="${esc(b.capacidad)}"></div>
          <p class="nota">Las cuentas pendientes o rechazadas no pueden iniciar recorridos.</p>
        </section>
      </div>
      <aside class="lateral">
        <section class="tarjeta">
          <h2>Resumen de la salida</h2>
          <p><strong>${ruta ? esc(ruta.nombre) : "Sin ruta"}</strong></p>
          <p class="nota">${esc(b.fecha)} · ${esc(b.hora)}</p>
          <p class="nota">Cupo · ${esc(b.capacidad)}</p>
          <p class="nota">Operador · ${operador ? esc(operador.nombre) : "Sin asignar"}</p>
        </section>
        ${error ? `<div class="aviso rojo"><strong>No se puede guardar.</strong><br>${esc(error)}</div>` : ""}
        <button class="boton boton-ancho ${error || estado.procesando ? "apagado" : ""}" data-accion="publicar-salida" ${error || estado.procesando ? "disabled" : ""}>${id ? "Guardar cambios" : "Publicar salida"}</button>
        <a class="boton-linea boton-ancho" href="#/salidas">Cancelar</a>
      </aside>
    </div>`;
  return shell("Transporte Exclusivo Estudiantil / Salidas", "/salidas", cuerpo);
}

export function leerBorradorSalida() {
  const b = estado.borradorSalida;
  if (!b || !document.getElementById("sal-ruta")) return;
  const leer = (id) => document.getElementById(id)?.value ?? "";
  b.rutaId = leer("sal-ruta");
  b.fecha = leer("sal-fecha");
  b.hora = leer("sal-hora");
  b.operadorId = leer("sal-operador");
  const unidadAntes = b.unidadId;
  b.unidadId = leer("sal-unidad");
  b.capacidad = leer("sal-capacidad").trim();
  const unidad = estado.unidades.find((u) => u.id === b.unidadId);
  if (unidad && b.unidadId !== unidadAntes) b.capacidad = String(unidad.capacidad);
}
