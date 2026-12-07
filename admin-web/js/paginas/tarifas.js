import { FB } from "../firebase.js";
import { estado } from "../estado.js";
import { shell } from "../layout.js";
import { dinero, encabezado, esc } from "../util.js";

export function paginaTarifas() {
  const t = estado.tarifas;
  if (t.cargando) return shell("Transporte Exclusivo Estudiantil / Tarifas", "/tarifas", "<p class='nota'>Cargando tarifas…</p>");
  const r = t.regla || { base: 10, costoKm: 1.5, porcentajeOperador: 0.7 };
  const ejemplo = Math.round(r.base + 10 * r.costoKm);
  const ing = t.ingresos;
  const cuerpo = `
    ${encabezado("Tarifas e ingresos", "Precio = base + km × costo por km, redondeado al peso. Km = distancia en línea recta de la parada a la última parada de la ruta.")}
    ${t.regla ? "" : `<div class="aviso">Aún no hay fórmula guardada: se cobra un precio fijo de $20. Guarda una para activar las tarifas por distancia.</div>`}
    <section class="tarjeta">
      <h2>Fórmula</h2>
      <form id="form-tarifas" class="grupo-campo">
        <label for="tar-base">Tarifa base (MXN)</label><input id="tar-base" type="number" min="0" step="0.5" value="${esc(r.base)}" required>
        <label for="tar-km" style="margin-top:8px">Costo por km (MXN)</label><input id="tar-km" type="number" min="0" step="0.1" value="${esc(r.costoKm)}" required>
        <label for="tar-op" style="margin-top:8px">Parte para el operador (%)</label><input id="tar-op" type="number" min="0" max="100" step="1" value="${esc(Math.round(r.porcentajeOperador * 100))}" required>
        ${t.error ? `<p class="error" role="alert">${esc(t.error)}</p>` : ""}
        <p class="nota" style="margin-top:8px">Ejemplo: una parada a 10 km cuesta ${dinero(ejemplo)}; el operador recibe ${dinero(ejemplo * r.porcentajeOperador)}.</p>
        <button class="boton" type="submit" style="margin-top:16px" ${estado.procesando ? "disabled" : ""}>Guardar fórmula</button>
      </form>
    </section>
    <div class="herramientas" style="margin-top:16px">
      <select class="campo" data-filtro="tar-dias">${[7, 30, 90].map((d) => `<option value="${d}" ${t.dias === d ? "selected" : ""}>Últimos ${d} días</option>`).join("")}</select>
    </div>
    <section class="metricas" style="grid-template-columns:repeat(4,1fr)">
      <article class="tarjeta"><div class="etiqueta">Cobrado</div><div class="numero">${ing ? dinero(ing.cobrado) : "—"}</div><p class="nota">${ing ? `${ing.pagos} pagos aprobados` : "Sin datos"}</p></article>
      <article class="tarjeta"><div class="etiqueta">Para operadores</div><div class="numero">${ing ? dinero(ing.paraOperadores) : "—"}</div></article>
      <article class="tarjeta"><div class="etiqueta">Comisión</div><div class="numero">${ing ? dinero(ing.comision) : "—"}</div></article>
      <article class="tarjeta"><div class="etiqueta">Pagos</div><div class="numero">${ing ? ing.pagos : "—"}</div></article>
    </section>
    <div class="aviso">Los ingresos salen de los pagos aprobados que confirmaron su reserva; los marcados para reembolso no cuentan. La comisión de Mercado Pago no está descontada.</div>`;
  return shell("Transporte Exclusivo Estudiantil / Tarifas", "/tarifas", cuerpo);
}

export async function cargarTarifas() {
  const t = estado.tarifas;
  t.cargando = true;
  t.error = "";
  try {
    const [regla, ingresos] = await Promise.all([
      FB.leerTarifas(),
      FB.resumenIngresos(t.dias).catch(() => null),
    ]);
    t.regla = regla;
    t.ingresos = ingresos;
  } catch {
    estado.aviso = "No se pudieron cargar las tarifas.";
  }
  t.cargando = false;
}
