// Registra en `auditoria` los cambios administrativos, con quién los hizo (#24).
import { onDocumentWrittenWithAuthContext } from "firebase-functions/v2/firestore";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { eventoDeAuditoria, textoBusqueda } from "../utils/auditoria";
import { COL } from "../constants";

const db = getFirestore();

function auditar(coleccion: string, ruta: string) {
  return onDocumentWrittenWithAuthContext(ruta, async (event) => {
    const antes = event.data?.before.data();
    const despues = event.data?.after.data();
    const evento = eventoDeAuditoria(coleccion, antes, despues);
    if (!evento) return;
    // Cambios hechos por Cloud Functions (Admin SDK) quedan como "sistema".
    const usuarioId = event.authType === "system" || event.authType === "unknown" ? null : event.authId ?? null;
    const entidadId = event.data?.after.id ?? event.data?.before.id ?? "";
    await db.collection(COL.auditoria).add({
      usuarioId,
      accion: evento.accion,
      entidad: coleccion,
      entidadId,
      datosPrevios: evento.datosPrevios,
      datosNuevos: evento.datosNuevos,
      busqueda: textoBusqueda({ accion: evento.accion, entidad: coleccion, entidadId, usuarioId }),
      timestamp: FieldValue.serverTimestamp(),
    });
  });
}

export const auditarUsuarios = auditar("usuarios", "usuarios/{id}");
export const auditarRutas = auditar("rutas", "rutas/{id}");
export const auditarParadas = auditar("paradas", "paradas/{id}");
export const auditarSalidas = auditar("salidas", "salidas/{id}");
export const auditarTarifas = auditar("config", "config/{id}");
export const auditarUnidades = auditar("unidades", "unidades/{id}");
