// Endpoints QR - Generación y validación (schema canónico)
import { onCall, HttpsError } from "firebase-functions/v2/https";
import * as logger from "firebase-functions/logger";
import { getFirestore, FieldValue, Transaction } from "firebase-admin/firestore";
import { v4 as uuidv4 } from "uuid";
import { exigirOperadorAprobado } from "../utils/permisos";
import { nuevaClaveFirma, verificarPase } from "../utils/firmaPase";
import { COL, ESTADO_SALIDA } from "../constants";

const db = getFirestore();

/**
 * Genera secreto QR para una salida (operador asignado).
 */
export const generarQrSalida = onCall<{ salidaId: string }>(
  async (request) => {
    const { salidaId } = request.data;
    const uid = request.auth?.uid;

    if (!uid) throw new HttpsError("unauthenticated", "No autenticado");

    const salidaSnap = await db.collection(COL.salidas).doc(salidaId).get();
    if (!salidaSnap.exists) throw new HttpsError("not-found", "Salida no encontrada");

    const salida = salidaSnap.data()!;
    if (salida.operadorId === uid) await exigirOperadorAprobado(uid);
    if (salida.operadorId !== uid) {
      throw new HttpsError("permission-denied", "No eres el operador de esta salida");
    }

    if (salida.estado !== ESTADO_SALIDA.enCurso) {
      throw new HttpsError("failed-precondition", "Solo salidas en curso generan QR");
    }

    const fecha = salida.fechaHoraSalida;
    if (!fecha || typeof fecha.toMillis !== "function") {
      throw new HttpsError("failed-precondition", "Salida sin fechaHoraSalida");
    }
    const qrRef = db.collection(COL.salidas).doc(salidaId).collection(COL.privado).doc("qr");
    const vigente = (await qrRef.get()).data();
    // Conserva el secreto vigente para no invalidar pases ya mostrados.
    if (vigente?.qrSecret && vigente.qrExpiraEn?.toDate() > new Date()) {
      // QR generado antes de #144: agrega la clave de firma de los pases.
      if (!vigente.claveFirma) await qrRef.update({ claveFirma: nuevaClaveFirma() });
      return {
        qrSecret: vigente.qrSecret as string,
        expiraEn: vigente.qrExpiraEn.toDate().toISOString(),
      };
    }

    const qrSecret = uuidv4();
    // Dos horas desde la hora programada o desde ahora si salió tarde.
    const expiraEn = new Date(Math.max(fecha.toMillis(), Date.now()) + 2 * 60 * 60 * 1000);

    await qrRef.set({
      qrSecret,
      // Firma los pases de los estudiantes; nunca se entrega a ningún cliente.
      claveFirma: nuevaClaveFirma(),
      qrExpiraEn: expiraEn,
      generadoEn: FieldValue.serverTimestamp(),
      generadoPor: uid,
    });

    await db.collection(COL.salidas).doc(salidaId).update({
      qrGenerado: true,
      qrGeneradoEn: FieldValue.serverTimestamp(),
      actualizadoEn: FieldValue.serverTimestamp(),
    });

    logger.info("QR generado", { salidaId });
    return { qrSecret, expiraEn: expiraEn.toISOString() };
  }
);

/**
 * Valida el pase del estudiante escaneado por el operador.
 * Payload exigido: `{reservaId}|{salidaId}|{firma}` (ver `utils/firmaPase`).
 */
export const validarQrAbordaje = onCall<{
  salidaId: string;
  qrScaneado: string;
  reservaId: string;
}>(
  async (request) => {
    const { salidaId, qrScaneado, reservaId } = request.data;
    const uid = request.auth?.uid;

    if (!uid) throw new HttpsError("unauthenticated", "No autenticado");

    const salidaSnap = await db.collection(COL.salidas).doc(salidaId).get();
    if (!salidaSnap.exists) throw new HttpsError("not-found", "Salida no encontrada");

    const salida = salidaSnap.data()!;
    if (salida.operadorId === uid) await exigirOperadorAprobado(uid);
    if (salida.operadorId !== uid) {
      throw new HttpsError("permission-denied", "No autorizado");
    }

    if (salida.estado !== ESTADO_SALIDA.enCurso) {
      throw new HttpsError("failed-precondition", "La salida no está en curso");
    }

    const qrSnap = await db
      .collection(COL.salidas)
      .doc(salidaId)
      .collection(COL.privado)
      .doc("qr")
      .get();
    if (!qrSnap.exists) {
      throw new HttpsError("failed-precondition", "QR no generado para esta salida");
    }

    const { claveFirma, qrExpiraEn } = qrSnap.data()!;
    if (typeof claveFirma !== "string" || !claveFirma) {
      throw new HttpsError("failed-precondition", "QR no generado para esta salida");
    }

    const verificacion = verificarPase(claveFirma, String(qrScaneado ?? ""), reservaId, salidaId);
    if (verificacion === "otraReserva") {
      return { valido: false, motivo: "Reserva no corresponde a esta salida" };
    }
    if (verificacion !== "valido") {
      return { valido: false, motivo: "QR inválido" };
    }

    if (qrExpiraEn && typeof qrExpiraEn.toDate === "function" && new Date() > qrExpiraEn.toDate()) {
      return { valido: false, motivo: "QR expirado" };
    }

    // Lectura y cambio en la misma transacción: dos escaneos no cuentan doble.
    const resultado = await db.runTransaction(async (tx: Transaction) => {
      const reservaRef = db.collection(COL.reservas).doc(reservaId);
      const salidaRef = db.collection(COL.salidas).doc(salidaId);

      const reservaSnap = await tx.get(reservaRef);
      if (!reservaSnap.exists) {
        return { motivo: "Reserva no existe" };
      }
      const reserva = reservaSnap.data()!;
      if (reserva.salidaId !== salidaId) {
        return { motivo: "Reserva no corresponde a esta salida" };
      }
      if (reserva.estado !== "reservada") {
        return { motivo: `Reserva en estado ${reserva.estado}` };
      }

      tx.update(reservaRef, {
        estado: "abordada",
        abordadaEn: FieldValue.serverTimestamp(),
        actualizadoEn: FieldValue.serverTimestamp(),
      });
      tx.update(salidaRef, {
        abordados: FieldValue.increment(1),
        actualizadoEn: FieldValue.serverTimestamp(),
      });
      return { reserva };
    });

    if (!resultado.reserva) {
      return { valido: false, motivo: resultado.motivo };
    }
    const reserva = resultado.reserva;

    const estudianteSnap = await db.collection(COL.usuarios).doc(reserva.estudianteId).get();
    const nombre = estudianteSnap.data()?.nombreCompleto ?? "Estudiante";

    return {
      valido: true,
      pasajero: nombre,
      estudianteId: reserva.estudianteId,
      paradaId: reserva.paradaId,
    };
  }
);
