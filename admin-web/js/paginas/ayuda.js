import { shell } from "../layout.js";
import { encabezado } from "../util.js";

export function paginaAviso() {
  const cuerpo = `${encabezado("Aviso de privacidad", "Texto de demostración para el panel de administración.")}
    <section class="tarjeta"><p>Los documentos de elegibilidad solo los consulta administración para aprobar o rechazar el acceso. Esta pantalla no guarda archivos ni se conecta a Storage.</p><p>Los nombres, matrículas y pagos que ves son ficticios y editables.</p><a class="boton-linea" href="#/perfil">Volver al perfil</a></section>`;
  return shell("Transporte Exclusivo Estudiantil / Perfil", "/perfil", cuerpo);
}

export function paginaAyuda() {
  const cuerpo = `${encabezado("Ayuda y datos de demostración", "Verificaciones conectadas a Firebase; el resto son datos de demostración.")}
    <section class="tarjeta"><p>Puedes recorrer el dashboard, las verificaciones, las rutas, las salidas, las incidencias, los usuarios y el perfil. Aprobar o rechazar una cuenta se guarda en Firebase; guardar una ruta o publicar una salida solo cambia esta sesión del navegador.</p><a class="boton" href="#/">Volver al dashboard</a></section>`;
  return shell("Transporte Exclusivo Estudiantil / Ayuda", "/", cuerpo);
}
