import { FB } from "../firebase.js";
import { urlSegura } from "../seguro.js";
import { estado } from "../estado.js";
import { paginar } from "../paginador.js";
import { shell } from "../layout.js";
import { repintarSinPerder } from "../render.js";
import { encabezado, esc, parseRuta, punto } from "../util.js";

export const TIPOS_CASO = { ayuda: "Ayuda", reporteUnidad: "Unidad en mal estado", reporteOperador: "Reporte de operador", unidadDescompuesta: "Unidad descompuesta" };

export const ESTADOS_CASO = { abierto: "Abierto", enAtencion: "En atención", cerrado: "Cerrado" };

export function paginaSoporte() {
  const so = estado.soporte;
  const lista = so.casos.filter((c) => (so.filtro === "todos" ? true : c.estado !== "cerrado"));
  const sel = so.casos.find((c) => c.id === so.seleccion);
  const fecha = (t) => (t?.toDate ? t.toDate().toLocaleString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
  const chat = !sel
    ? `<p class="nota">Elige un caso para ver la conversación.</p>`
    : `<h2>${esc(sel.asunto)}</h2>
       <p>${esc(TIPOS_CASO[sel.tipo] || sel.tipo)} · ${punto(ESTADOS_CASO[sel.estado] || sel.estado)}${sel.salidaId ? ` · Salida ${esc(sel.salidaId)}` : ""}</p>
       <div style="max-height:360px;overflow:auto;margin:12px 0">${so.mensajes.map((m) => `<div style="margin:6px 0;text-align:${m.autor === sel.creadoPor ? "left" : "right"}"><span style="display:inline-block;padding:8px 10px;border-radius:10px;background:${m.autor === sel.creadoPor ? "#F4F7F6" : "#D6EDE9"}">${esc(m.texto)}</span><br><small class="nota">${esc(fecha(m.creadoEn))}</small></div>`).join("") || "<p class='nota'>Sin mensajes.</p>"}</div>
       <form id="form-respuesta" class="grupo-campo"><label for="respuesta">Responder</label><textarea id="respuesta" maxlength="1000" rows="3"></textarea>
       <button class="boton" type="submit" style="margin-top:8px" ${estado.procesando ? "disabled" : ""}>Enviar</button></form>
       <div class="herramientas" style="margin-top:12px">
         ${["enAtencion", "cerrado"].filter((e) => e !== sel.estado).map((e) => `<button class="boton-linea" data-accion="caso-estado" data-estado="${e}">${e === "cerrado" ? "Cerrar caso" : "Marcar en atención"}</button>`).join("")}
         ${sel.tipo === "unidadDescompuesta" && sel.salidaId ? `<button class="boton-rojo" data-accion="caso-cancelar-salida" data-id="${esc(sel.salidaId)}">Cancelar la salida</button>` : ""}
       </div>
       ${sel.tipo === "unidadDescompuesta" ? `<p class="nota">Asigna otra unidad u operador editando la salida, o cancélala si no hay reemplazo; avisa la nueva hora en este chat.</p>` : ""}`;
  const crear = estado.perfil.esSoporte ? "" : `
    <section class="tarjeta" style="margin-top:16px"><h2>Cuentas de soporte</h2>
      <form id="form-soporte" class="grupo-campo">
        <label for="sop-nombre">Nombre</label><input id="sop-nombre" required>
        <label for="sop-correo" style="margin-top:8px">Correo</label><input id="sop-correo" type="email" required>
        <button class="boton" type="submit" style="margin-top:8px" ${estado.procesando ? "disabled" : ""}>Crear cuenta de soporte</button>
      </form>
      ${urlSegura(so.enlace) ? `<p class="nota">Cuenta creada. Envía este enlace a la persona para que ponga su contraseña:</p><p><a href="${esc(urlSegura(so.enlace))}" target="_blank" rel="noopener">Enlace para la contraseña</a></p>` : ""}
      <p class="nota">Soporte responde casos y puede cancelar salidas; no verifica cuentas ni ve ingresos.</p>
    </section>`;
  const pag = paginar("soporte", lista);
  const cuerpo = `
    ${encabezado("Soporte", "Casos de estudiantes y operadores con su chat.")}
    <div class="herramientas"><select class="campo" data-filtro="sop-filtro"><option value="abiertos" ${so.filtro === "abiertos" ? "selected" : ""}>Abiertos y en atención</option><option value="todos" ${so.filtro === "todos" ? "selected" : ""}>Todos</option></select></div>
    <div class="dos">
      <section class="tarjeta tabla-caja"><table>
        <thead><tr><th>Caso</th><th>Tipo</th><th>Estado</th></tr></thead>
        <tbody>${pag.filas.map((c) => `<tr class="fila" data-accion="caso-sel" data-id="${esc(c.id)}"><td><strong>${esc(c.asunto)}</strong><br><small class="nota">${esc(c.ultimoMensaje || "")}</small></td><td>${esc(TIPOS_CASO[c.tipo] || c.tipo)}</td><td>${punto(ESTADOS_CASO[c.estado] || c.estado)}</td></tr>`).join("") || `<tr><td colspan="3">No hay casos.</td></tr>`}</tbody>
      </table>${pag.pie}</section>
      <aside class="lateral"><section class="tarjeta">${chat}</section></aside>
    </div>${crear}`;
  return shell("Soporte", "/soporte", cuerpo);
}

export async function cargarSoporte() {
  const so = estado.soporte;
  if (so.dejar) return;
  so.dejar = await FB.escucharCasos((casos) => {
    so.casos = casos;
    if (parseRuta().path === "/soporte") repintarSinPerder();
  });
}
