// Lista de abordaje: datos mínimos de los pasajeros para el operador.
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore, DocumentReference } from "firebase-admin/firestore";
import { exigirOperadorAprobado } from "../utils/permisos";
import { COL } from "../constants";

const db = getFirestore();

/**
 * Nombre y parada de cada reserva de una salida. Las reglas no permiten al
 * operador leer `usuarios`, así que solo se exponen estos dos datos.
 */
export const listarPasajerosSalida = onCall<{ salidaId: string }>(
  async (request) => {
    const uid = request.auth?.uid;
    if (!uid) throw new HttpsError("unauthenticated", "No autenticado");
    const { salidaId } = request.data;
    if (!salidaId) {
      throw new HttpsError("invalid-argument", "salidaId es obligatorio");
    }

    const salida = (await db.collection(COL.salidas).doc(salidaId).get()).data();
    if (!salida) throw new HttpsError("not-found", "Salida no encontrada");
    if (salida.operadorId === uid) await exigirOperadorAprobado(uid);
    if (salida.operadorId !== uid) {
      throw new HttpsError("permission-denied", "No autorizado");
    }

    const reservas = await db
      .collection(COL.reservas)
      .where("salidaId", "==", salidaId)
      .where("estado", "in", ["reservada", "abordada"])
      .get();

    const leer = async (ref: DocumentReference, campo: string) =>
      (await ref.get()).data()?.[campo] as string | undefined;

    const pasajeros = await Promise.all(
      reservas.docs.map(async (doc) => {
        const { estudianteId, paradaId } = doc.data();
        return {
          reservaId: doc.id,
          nombre:
            (await leer(db.collection(COL.usuarios).doc(estudianteId), "nombreCompleto")) ??
            "Estudiante",
          parada: paradaId
            ? (await leer(db.collection(COL.paradas).doc(paradaId), "nombre")) ?? "Parada"
            : "Parada",
        };
      }),
    );
    return { pasajeros };
  },
);
