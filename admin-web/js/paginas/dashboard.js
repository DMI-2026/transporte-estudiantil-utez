import { estado } from "../estado.js";
import { paginar } from "../paginador.js";
import { shell } from "../layout.js";
import { esc, icono, pendientes, punto, salidasDeHoy } from "../util.js";

export function paginaDashboard() {
  const hoy = salidasDeHoy();
  const enCurso = hoy.filter((item) => item.estado === "En curso").length;
  const reservados = hoy.reduce((suma, item) => suma + item.reservados, 0);
  const cupo = hoy.reduce((suma, item) => suma + item.capacidad, 0);
  const activas = estado.incidencias.filter((item) => item.estado !== "Cerrado");
  const abiertos = estado.incidencias.filter((item) => item.estado === "Abierto").length;
  const enRevision = estado.incidencias.filter((item) => item.estado === "En revisión").length;
  const pag = paginar("dashboard", hoy);
  const pend = pendientes();
  const kpi = (href, ico, etiqueta, numero, nota) => `<a class="kpi" href="${href}"><span class="kpi-ico">${icono(ico)}</span><span class="kpi-txt"><small>${etiqueta}</small><strong>${numero}</strong><em>${nota}</em></span></a>`;
  const cuerpo = `
    <section class="kpis">
      ${kpi("#/salidas", "cal", "Salidas de hoy", hoy.length, `${new Set(hoy.map((s) => s.rutaId)).size} rutas · ${enCurso} en curso`)}
      ${kpi("#/salidas", "user", "Lugares reservados", reservados, `De ${cupo} asientos · ${cupo ? Math.round((reservados / cupo) * 1000) / 10 : 0}%`)}
      ${kpi("#/verificaciones", "check", "Verificaciones pendientes", pend.length, `${pend.filter((v) => v.rol === "Estudiante").length} estudiantes · ${pend.filter((v) => v.rol === "Operador").length} operadores`)}
      ${kpi("#/incidencias", "alerta", "Incidencias activas", activas.length, `${abiertos} abiertos · ${enRevision} en revisión`)}
    </section>
    <div>
      <section>
        <div class="bloque-titulo"><h2>Salidas de hoy</h2><span>${new Date().toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" })}</span></div>
        <div class="tarjeta tabla-caja">
          <table>
            <thead><tr><th>Salida / ruta</th><th>Operador</th><th>Reservas</th><th>Estado</th></tr></thead>
            <tbody>${pag.filas.map((item) => `<tr class="fila" data-accion="ir" data-href="#/salidas"><td>${esc(item.hora)} · ${esc(item.ruta)}</td><td>${esc(item.operador)}</td><td>${item.reservados} / ${item.capacidad}</td><td>${punto(item.estado)}</td></tr>`).join("") || `<tr><td colspan="4">No hay salidas programadas hoy.</td></tr>`}</tbody>
          </table>
        </div>
        ${pag.pie}
      </section>
      <div class="dos-cards">
        <section class="tarjeta lista-avisos">
          <div class="lista-avisos-cab"><h2>Requiere tu atención</h2><span>${pend.length ? `${pend.length} pendientes` : "Al día"}</span></div>
          ${pend.slice(0, 4).map((item) => `<a class="aviso-fila" href="#/verificaciones/${esc(item.id)}"><span class="aviso-ico">${icono("check")}</span><span class="aviso-txt"><strong>Verificar a ${esc(item.nombre)}</strong><small>${esc(item.rol)} · solicitud ${esc(item.folio ?? item.id)}</small></span></a>`).join("") || `<p class="aviso-vacio">No hay verificaciones pendientes.</p>`}
          <a class="aviso-mas" href="#/verificaciones">Ver todas las solicitudes</a>
        </section>
        <section class="tarjeta lista-avisos">
          <div class="lista-avisos-cab"><h2>Incidencias recientes</h2><span>${activas.length ? `${activas.length} activas` : "Sin activas"}</span></div>
          ${activas.slice(0, 4).map((item) => `<a class="aviso-fila" href="#/incidencias/${esc(item.id)}"><span class="aviso-ico">${icono("alerta")}</span><span class="aviso-txt"><strong>${esc(item.categoria)} · ${esc(item.id)}</strong><small>${esc(item.ruta || "Sin ruta")} · ${esc(item.autor)} · ${esc(item.estado)}</small></span></a>`).join("") || `<p class="aviso-vacio">No hay incidencias activas.</p>`}
          <a class="aviso-mas" href="#/incidencias">Ver todas las incidencias</a>
        </section>
      </div>
    </div>`;
  return shell("Dashboard", "/", cuerpo);
}
