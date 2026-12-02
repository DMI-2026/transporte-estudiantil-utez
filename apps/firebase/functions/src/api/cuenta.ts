// Baja de cuenta (ARCO / H-02): borra perfil, credencial y Auth.
import { onCall, HttpsError } from "firebase-functions/v2/https";
import * as logger from "firebase-functions/logger";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";

const db = getFirestore();
const auth = getAuth();

/**
 * Elimina la cuenta del usuario autenticado: Storage credenciales,
 * documento usuarios/{uid} y usuario de Auth.
 */
export const eliminarCuenta = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) {
    throw new HttpsError("unauthenticated", "Debes iniciar sesión.");
  }

  try {
    const bucket = getStorage().bucket();
    await bucket.deleteFiles({ prefix: `credenciales/${uid}/` });
  } catch (error) {
    // Si no hay archivos o el bucket falla, seguimos con Firestore/Auth.
    logger.warn("No se pudieron borrar archivos de credencial", { uid, error });
  }

  try {
    await db.collection("usuarios").doc(uid).delete();
  } catch (error) {
    logger.error("No se pudo borrar el perfil", { uid, error });
    throw new HttpsError(
      "internal",
      "No se pudo eliminar el perfil. Inténtalo de nuevo."
    );
  }

  try {
    await auth.deleteUser(uid);
  } catch (error) {
    logger.error("No se pudo borrar el usuario Auth", { uid, error });
    throw new HttpsError(
      "internal",
      "No se pudo eliminar la cuenta. Inténtalo de nuevo."
    );
  }

  logger.info("Cuenta eliminada (ARCO)", { uid });
  return { success: true };
});
