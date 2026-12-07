// Pase de abordaje para el estudiante (secreto solo en Functions).
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";
import { paseFirmado } from "../utils/firmaPase";
import { COL } from "../constants";

const db = getFirestore();

/**
 * Devuelve el payload QR del pase sin exponer la colección privado al cliente.
 * Payload: `{reservaId}|{salidaId}|{firma}` para `validarQrAbordaje`. La firma
 * es un HMAC por reserva; la clave nunca sale del servidor (#144).
 */
export const obtenerPaseAbordaje = onCall<{ reservaId: string }>(
  async (request) => {
    const uid = request.auth?.uid;
    if (!uid) {
      throw new HttpsError("unauthenticated", "Usuario no autenticado");
    }
    const { reservaId } = request.data;
    if (!reservaId) {
      throw new HttpsError("invalid-argument", "reservaId es obligatorio");
    }

    const reservaSnap = await db.collection(COL.reservas).doc(reservaId).get();
    if (!reservaSnap.exists) {
      throw new HttpsError("not-found", "Reserva no encontrada");
    }
    const reserva = reservaSnap.data()!;
    if (reserva.estudianteId !== uid) {
      throw new HttpsError("permission-denied", "No autorizado");
    }
    if (reserva.estado !== "reservada") {
      throw new HttpsError(
        "failed-precondition",
        `La reserva está en estado ${reserva.estado}`,
      );
    }

    const salidaId = reserva.salidaId as string;
    const qrSnap = await db
      .collection(COL.salidas)
      .doc(salidaId)
      .collection(COL.privado)
      .doc("qr")
      .get();
    if (!qrSnap.exists) {
      throw new HttpsError(
        "failed-precondition",
        "El operador aún no generó el QR de la salida",
      );
    }
    const claveFirma = qrSnap.data()?.claveFirma;
    if (typeof claveFirma !== "string" || !claveFirma) {
      throw new HttpsError("failed-precondition", "QR incompleto");
    }

    return {
      payload: paseFirmado(claveFirma, reservaId, salidaId),
      salidaId,
      reservaId,
    };
  },
);
