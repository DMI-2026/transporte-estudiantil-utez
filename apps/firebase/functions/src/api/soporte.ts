// Cuentas del personal de soporte (#122). Solo el admin las crea.
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { correoValido } from "../utils/soporte";
import { COL, ROL } from "../constants";

const db = getFirestore();

/**
 * Crea la cuenta y devuelve un enlace para que la persona ponga su
 * contraseña. Cliente (admin-web): httpsCallable('crearCuentaSoporte').
 */
export const crearCuentaSoporte = onCall<{ correo?: string; nombre?: string }>(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "No autenticado");
  const rol = (await db.collection(COL.usuarios).doc(uid).get()).data()?.rol;
  if (rol !== ROL.administrador) throw new HttpsError("permission-denied", "Solo administrador");
  const correo = request.data?.correo;
  const nombre = typeof request.data?.nombre === "string" ? request.data.nombre.trim() : "";
  if (!correoValido(correo) || nombre.length < 3) {
    throw new HttpsError("invalid-argument", "Escribe un correo y un nombre válidos.");
  }
  const auth = getAuth();
  let usuario;
  try {
    usuario = await auth.createUser({ email: correo.trim(), displayName: nombre });
  } catch {
    throw new HttpsError("already-exists", "Ya existe una cuenta con ese correo.");
  }
  await db.collection(COL.usuarios).doc(usuario.uid).set({
    email: correo.trim(),
    nombreCompleto: nombre,
    rol: "soporte",
    estadoVerificacion: "aprobada",
    creadoEn: FieldValue.serverTimestamp(),
    creadoPor: uid,
  });
  await auth.setCustomUserClaims(usuario.uid, { rol: "soporte", verificado: true });
  const enlace = await auth.generatePasswordResetLink(correo.trim());
  return { uid: usuario.uid, enlace };
});
