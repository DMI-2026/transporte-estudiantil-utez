// Endpoints de Notificaciones Push (FCM)
import { onCall, HttpsError } from "firebase-functions/v2/https";
import * as logger from "firebase-functions/logger";
import { getFirestore } from "firebase-admin/firestore";
import { getMessaging, MulticastMessage } from "firebase-admin/messaging";
import { esOperadorAprobado, exigirAdministrador } from "../utils/permisos";
import { COL, ROL } from "../constants";

const db = getFirestore();
const messaging = getMessaging();

interface SendNotificationRequest {
  userId: string;
  title: string;
  body: string;
  data?: Record<string, string>;
}

/**
 * Envía notificación push a un usuario específico
 */
export const enviarNotificacion = onCall<SendNotificationRequest>(
  async (request) => {
    const { userId, title, body, data } = request.data;
    const uid = request.auth?.uid;

    if (!uid) throw new HttpsError("unauthenticated", "No autenticado");

    // Push a cualquier usuario: solo el administrador (#126).
    await exigirAdministrador(uid);

    // Obtener tokens FCM del usuario
    const tokensSnap = await db.collection(COL.usuarios).doc(userId).collection(COL.dispositivos).get();
    const tokens = tokensSnap.docs
      .map((doc) => doc.data().fcmToken ?? doc.data().token)
      .filter(Boolean);

    if (tokens.length === 0) {
      return { sent: 0, message: "Usuario sin dispositivos registrados" };
    }

    const message: MulticastMessage = {
      notification: { title, body },
      data: data || {},
      tokens,
    };

    try {
      const response = await messaging.sendEachForMulticast(message);
      logger.info("Notificación enviada", { userId, success: response.successCount, failure: response.failureCount });

      // Limpiar tokens inválidos
      if (response.failureCount > 0) {
        const invalidTokens: string[] = [];
        response.responses.forEach((resp, idx) => {
          if (!resp.success && resp.error?.code === "messaging/registration-token-not-registered") {
            invalidTokens.push(tokens[idx]);
          }
        });
        if (invalidTokens.length > 0) {
          // Borrar los dispositivos cuyo token ya no existe.
          const dispositivos = db.collection(COL.usuarios).doc(userId).collection(COL.dispositivos);
          for (const token of invalidTokens) {
            const snap = await dispositivos.where("token", "==", token).get();
            await Promise.all(snap.docs.map((d) => d.ref.delete()));
          }
        }
      }

      return { sent: response.successCount };
    } catch (error) {
      logger.error("Error enviando notificación", { error, userId });
      throw new HttpsError("internal", "Error enviando notificación");
    }
  }
);

/**
 * Notificación masiva a todos los usuarios de una salida
 */
export const notificarPasajerosSalida = onCall<{ salidaId: string; title: string; body: string }>(
  async (request) => {
    const { salidaId, title, body } = request.data;
    const uid = request.auth?.uid;

    if (!uid) throw new HttpsError("unauthenticated", "No autenticado");

    // Verificar operador de la salida
    const salidaSnap = await db.collection(COL.salidas).doc(salidaId).get();
    if (!salidaSnap.exists) throw new HttpsError("not-found", "Salida no encontrada");

    const salida = salidaSnap.data()!;
    const caller = (await db.collection(COL.usuarios).doc(uid).get()).data();
    const esSuOperador = salida.operadorId === uid && esOperadorAprobado(caller);
    if (!esSuOperador && caller?.rol !== ROL.administrador) {
      throw new HttpsError("permission-denied", "No autorizado");
    }

    // Obtener reservas confirmadas de la salida
    const reservasSnap = await db
      .collection(COL.reservas)
      .where("salidaId", "==", salidaId)
      .where("estado", "==", "reservada")
      .get();

    const userIds = [
      ...new Set(
        reservasSnap.docs
          .map((doc) => doc.data().estudianteId)
          .filter((id): id is string => typeof id === "string"),
      ),
    ];

    // Enviar en paralelo (batch de 500 tokens por request FCM)
    let totalSent = 0;
    for (const userId of userIds) {
      const tokensSnap = await db.collection(COL.usuarios).doc(userId).collection(COL.dispositivos).get();
      const tokens = tokensSnap.docs
        .map((doc) => doc.data().fcmToken ?? doc.data().token)
        .filter(Boolean);
      if (tokens.length === 0) continue;

      const message: MulticastMessage = {
        notification: { title, body },
        data: { salidaId, tipo: "salida" },
        tokens,
      };

      const response = await messaging.sendEachForMulticast(message);
      totalSent += response.successCount;
    }

    return { usuariosNotificados: userIds.length, tokensEnviados: totalSent };
  }
);