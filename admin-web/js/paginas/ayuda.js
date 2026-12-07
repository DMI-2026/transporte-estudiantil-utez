import { shell } from "../layout.js";
import { encabezado } from "../util.js";

export function paginaAviso() {
  const cuerpo = `${encabezado("Aviso de privacidad", "Texto de demostración para el panel de administración.")}
    <section class="tarjeta"><p>Los documentos de elegibilidad solo los consulta administración para aprobar o rechazar el acceso. Esta pantalla no guarda archivos ni se conecta a Storage.</p><p>Los nombres, matrículas y pagos que ves son ficticios y editables.</p><a class="boton-linea" href="#/perfil">Volver al perfil</a></section>`;
  return shell("Aviso de privacidad", "/perfil", cuerpo);
}

