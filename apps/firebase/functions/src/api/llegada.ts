// Llegada del operador a la siguiente parada (#115).
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import * as logger from "firebase-functions/logger";
import { evaluarLlegada } from "../utils/llegada";
import { exigirOperadorAprobado } from "../utils/permisos";
import { COL, ESTADO_SALIDA } from "../constants";

const db = getFirestore();

/**
 * Avanza `paradaActual` solo si la última ubicación del autobús está a menos
 * de 150 m de la siguiente parada, o con un motivo de llegada manual que
 * queda registrado en `salidas/{id}/llegadasManuales`.
 * Cliente: httpsCallable('registrarLlegada', { salidaId, motivoManual? }).
 */
export const registrarLlegada = onCall<{ salidaId?: string; motivoManual?: string }>(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "No autenticado");
  const salidaId = request.data?.salidaId;
  if (typeof salidaId !== "string" || salidaId.length === 0) {
    throw new HttpsError("invalid-argument", "Falta la salida");
  }
  const motivoManual = request.data?.motivoManual;
  const salidaRef = db.collection(COL.salidas).doc(salidaId);

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(salidaRef);
    const salida = snap.data();
    if (!salida) throw new HttpsError("not-found", "Salida no encontrada");
    if (salida.operadorId !== uid) throw new HttpsError("permission-denied", "No es tu salida");
    await exigirOperadorAprobado(uid);
    if (salida.estado !== ESTADO_SALIDA.enCurso) throw new HttpsError("failed-precondition", "El recorrido no está en curso.");

    const paradas = await tx.get(
      db.collection(COL.paradas).where("rutaId", "==", salida.rutaId).orderBy("orden"),
    );
    const actual = typeof salida.paradaActual === "number" ? salida.paradaActual : 0;
    const siguiente = paradas.docs[actual + 1];
    if (!siguiente) throw new HttpsError("failed-precondition", "Ya llegaste a la última parada.");

    const evaluacion = evaluarLlegada({
      ubicacion: salida.ubicacionActual ?? null,
      ubicacionEn: salida.ubicacionEn?.toDate?.() ?? null,
      parada: siguiente.data().ubicacion ?? null,
      ahora: new Date(),
      motivoManual,
    });
    if (!evaluacion.ok) throw new HttpsError("failed-precondition", evaluacion.motivo);

    tx.update(salidaRef, {
      paradaActual: actual + 1,
      llegadaParadaEn: FieldValue.serverTimestamp(),
      actualizadoEn: FieldValue.serverTimestamp(),
    });
    if (evaluacion.manual) {
      tx.create(salidaRef.collection(COL.llegadasManuales).doc(), {
        paradaId: siguiente.id,
        operadorId: uid,
        motivo: String(motivoManual).trim().slice(0, 120),
        ubicacion: salida.ubicacionActual ?? null,
        creadaEn: FieldValue.serverTimestamp(),
      });
      logger.info("Llegada manual", { salidaId, paradaId: siguiente.id });
    }
    return { paradaActual: actual + 1, manual: evaluacion.manual };
  });
});
