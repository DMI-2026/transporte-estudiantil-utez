import { estado } from "../estado.js";
import { shell } from "../layout.js";
import { encabezado, esc, icono, pendientes, punto, salidasDeHoy } from "../util.js";

export function paginaDashboard() {
  const hoy = salidasDeHoy();
  const enCurso = hoy.filter((item) => item.estado === "En curso").length;
  const reservados = hoy.reduce((suma, item) => suma + item.reservados, 0);
  const cupo = hoy.reduce((suma, item) => suma + item.capacidad, 0);
  const activas = estado.incidencias.filter((item) => item.estado !== "Cerrado");
  const abiertos = estado.incidencias.filter((item) => item.estado === "Abierto").length;
  const enRevision = estado.incidencias.filter((item) => item.estado === "En revisión").length;
  const cuerpo = `
    ${encabezado("Resumen del servicio", DATOS.actualizado, `<a class="boton" href="#/salidas/nueva">+ Crear salida</a>`)}
    <section class="metricas">
      <article class="tarjeta"><div class="etiqueta">Salidas de hoy ${icono("cal")}</div><div class="numero">${hoy.length}</div><p class="nota">${new Set(hoy.map((s) => s.rutaId)).size} rutas · ${enCurso} en curso</p></article>
      <article class="tarjeta"><div class="etiqueta">Lugares reservados</div><div class="numero">${reservados}</div><p class="nota">De ${cupo} asientos · ${cupo ? Math.round((reservados / cupo) * 1000) / 10 : 0}%</p></article>
      <article class="tarjeta"><div class="etiqueta">Verificaciones pendientes ${icono("check")}</div><div class="numero">${pendientes().length}</div><p class="nota">${pendientes().filter((v) => v.rol === "Estudiante").length} estudiantes · ${pendientes().filter((v) => v.rol === "Operador").length} operadores</p></article>
      <article class="tarjeta"><div class="etiqueta">Incidencias activas ${icono("alerta")}</div><div class="numero">${activas.length}</div><p class="nota">${abiertos} abiertos · ${enRevision} en revisión</p></article>
    </section>
    <div class="rejilla">
      <section>
        <div class="bloque-titulo"><h2>Salidas de hoy</h2><span>${DATOS.fechaCorte}</span></div>
        <div class="tarjeta tabla-caja">
          <table>
            <thead><tr><th>Salida / ruta</th><th>Operador</th><th>Reservas</th><th>Estado</th></tr></thead>
            <tbody>${hoy.map((item) => `<tr class="fila" data-accion="ir" data-href="#/salidas"><td>${esc(item.hora)} · ${esc(item.ruta)}</td><td>${esc(item.operador)}</td><td>${item.reservados} / ${item.capacidad}</td><td>${punto(item.estado)}</td></tr>`).join("") || `<tr><td colspan="4">No hay salidas programadas hoy.</td></tr>`}</tbody>
          </table>
        </div>
        <p class="pie-tabla"><span>${hoy.length} registros · Página 1 de 1</span></p>
      </section>
      <aside class="lateral">
        <section class="tarjeta">
          <h2>Requiere tu atención</h2>
          <p class="nota">${pendientes().length} pendientes</p>
          ${pendientes().slice(0, 2).map((item) => `<div class="item-atencion"><strong>Revisión de documentos</strong><span>${esc(item.nombre)} · ${esc(item.rol)}</span></div>`).join("")}
          <a class="boton-linea boton-ancho" href="#/verificaciones">Ver solicitudes</a>
        </section>
        <section class="tarjeta">
          <h2>Incidencias recientes</h2>
          ${activas.slice(0, 2).map((item) => `<div class="item-atencion"><strong>${esc(item.id)} · ${esc(item.categoria)}</strong><span>${esc(item.salida)} · ${esc(item.autor)} · ${esc(item.estado)}</span></div>`).join("")}
          <a class="boton-linea boton-ancho" href="#/incidencias">Ver incidencias</a>
        </section>
      </aside>
    </div>
    <p class="nota" style="margin-top:18px">Verificaciones, catálogo, incidencias y usuarios se leen desde Firebase.</p>`;
  return shell("Transporte Exclusivo Estudiantil / Dashboard", "/", cuerpo);
}
