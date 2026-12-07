// Cuentas del personal de soporte (#122). Solo el admin las crea.
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { correoValido } from "../utils/soporte";
import { rolPersonalValido } from "../utils/cuentas";
import { COL, ROL } from "../constants";

const db = getFirestore();

/**
 * Crea una cuenta del personal (administrador, operador o soporte) y devuelve
 * un enlace para que la persona ponga su contraseña. El operador queda aprobado
 * porque lo da de alta un administrador (casos fuera del registro normal).
 * Cliente (admin-web): httpsCallable('crearCuentaPersonal').
 */
async function crearCuenta(
  uid: string | undefined,
  data: { correo?: string; nombre?: string; rol?: string } | undefined,
) {
  if (!uid) throw new HttpsError("unauthenticated", "No autenticado");
  const quien = (await db.collection(COL.usuarios).doc(uid).get()).data();
  if (quien?.rol !== ROL.administrador) throw new HttpsError("permission-denied", "Solo administrador");
  if (quien.suspendido === true) throw new HttpsError("permission-denied", "Tu cuenta está suspendida");
  const rol = rolPersonalValido(data?.rol);
  if (!rol) throw new HttpsError("invalid-argument", "Elige un tipo de cuenta válido.");
  const correo = data?.correo;
  const nombre = typeof data?.nombre === "string" ? data.nombre.trim() : "";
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
    rol,
    estadoVerificacion: "aprobada",
    creadoEn: FieldValue.serverTimestamp(),
    creadoPor: uid,
  });
  await auth.setCustomUserClaims(usuario.uid, { rol, verificado: true });
  const enlace = await auth.generatePasswordResetLink(correo.trim());
  return { uid: usuario.uid, enlace };
}

export const crearCuentaPersonal = onCall<{ correo?: string; nombre?: string; rol?: string }>((request) =>
  crearCuenta(request.auth?.uid, request.data),
);

/** Se conserva por compatibilidad: crea siempre una cuenta de soporte. */
export const crearCuentaSoporte = onCall<{ correo?: string; nombre?: string }>((request) =>
  crearCuenta(request.auth?.uid, { ...request.data, rol: ROL.soporte }),
);
