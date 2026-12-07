// Baja de cuenta (ARCO / H-02, #145): borra o anonimiza todos los datos del usuario.
import { onCall, HttpsError } from "firebase-functions/v2/https";
import * as logger from "firebase-functions/logger";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import {
  carpetasDeUsuario,
  CUENTA_ELIMINADA,
  esUsuarioInexistente,
  pagoRequiereReembolso,
  reservaLiberaAsiento,
} from "../utils/bajaCuenta";
import { COL } from "../constants";

const db = getFirestore();
const auth = getAuth();

/**
 * Elimina la cuenta del usuario autenticado. Cada paso se puede repetir sin
 * daño, así que si algo falla a medias el usuario puede reintentar; la cuenta
 * de Auth se borra al final.
 *
 * - Fotos de credencial, expediente y reportes: se borran.
 * - Reservas: las vigentes se cancelan y liberan su asiento; todas se borran.
 * - Pagos: se conservan por contabilidad sin el uid (y quedan para reembolso
 *   si la reserva se canceló).
 * - Reportes: se conservan sin autor ni foto.
 * - Casos de soporte, viajes compartidos, perfil, expediente y dispositivos: se borran.
 */
export const eliminarCuenta = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) {
    throw new HttpsError("unauthenticated", "Debes iniciar sesión.");
  }

  try {
    // 1. Archivos en Storage.
    const bucket = getStorage().bucket();
    for (const carpeta of carpetasDeUsuario(uid)) {
      await bucket.deleteFiles({ prefix: carpeta }).catch((error) => {
        logger.warn("No se pudieron borrar archivos", { uid, carpeta, error });
      });
    }

    // 2. Reservas: cancelar las vigentes (asiento y pago) y borrarlas.
    const reservas = await db.collection(COL.reservas).where("estudianteId", "==", uid).get();
    for (const r of reservas.docs) {
      await db.runTransaction(async (tx) => {
        const reserva = (await tx.get(r.ref)).data();
        if (!reserva) return;
        const salidaRef = db.collection(COL.salidas).doc(String(reserva.salidaId));
        const pagoRef = db.collection(COL.pagos).doc(r.id);
        const [salida, pago] = await Promise.all([tx.get(salidaRef), tx.get(pagoRef)]);
        const libera = reservaLiberaAsiento(reserva.estado, salida.data()?.estado);
        if (libera) {
          tx.update(salidaRef, {
            asientosDisponibles: FieldValue.increment(1),
            actualizadoEn: FieldValue.serverTimestamp(),
          });
        }
        if (pago.exists) {
          tx.update(pagoRef, {
            estudianteId: CUENTA_ELIMINADA,
            ...(pagoRequiereReembolso(pago.data()?.estado, libera) ? { requiereReembolso: true } : {}),
          });
        }
        tx.delete(r.ref);
      });
    }

    // 3. Pagos sueltos (sin reserva): conservar sin el uid.
    const pagos = await db.collection(COL.pagos).where("estudianteId", "==", uid).get();
    await Promise.all(pagos.docs.map((p) => p.ref.update({ estudianteId: CUENTA_ELIMINADA })));

    // 4. Reportes: conservar sin autor ni foto.
    const reportes = await db.collection(COL.reportes).where("reportadoPor", "==", uid).get();
    await Promise.all(
      reportes.docs.map((r) => r.ref.update({ reportadoPor: CUENTA_ELIMINADA, fotoUrl: FieldValue.delete() })),
    );

    // 5. Casos de soporte (con su chat) y viajes compartidos.
    const casos = await db.collection(COL.casos).where("creadoPor", "==", uid).get();
    for (const c of casos.docs) await db.recursiveDelete(c.ref);
    const compartidos = await db.collection(COL.viajesCompartidos).where("creadoPor", "==", uid).get();
    await Promise.all(compartidos.docs.map((v) => v.ref.delete()));

    // 6. Perfil con expediente y dispositivos.
    await db.recursiveDelete(db.collection(COL.usuarios).doc(uid));
  } catch (error) {
    logger.error("No se pudieron eliminar los datos", { uid, error });
    throw new HttpsError("internal", "No se pudieron eliminar tus datos. Inténtalo de nuevo.");
  }

  // 7. Al final, la cuenta de acceso. Si ya no existe, la baja ya estaba hecha.
  try {
    await auth.deleteUser(uid);
  } catch (error) {
    if (!esUsuarioInexistente(error)) {
      logger.error("No se pudo borrar el usuario Auth", { uid, error });
      throw new HttpsError("internal", "No se pudo eliminar la cuenta. Inténtalo de nuevo.");
    }
  }

  logger.info("Cuenta eliminada (ARCO)", { uid });
  return { success: true };
});
