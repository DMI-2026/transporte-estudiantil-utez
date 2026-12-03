// Permisos de las callables (#126): rol y cuenta aprobada.
import { HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";

/** Operador con cuenta aprobada (uno suspendido o pendiente no actúa como operador). */
export function esOperadorAprobado(usuario: { rol?: unknown; estadoVerificacion?: unknown } | undefined): boolean {
  return usuario?.rol === "operador" && usuario.estadoVerificacion === "aprobada";
}

export async function exigirOperadorAprobado(uid: string): Promise<void> {
  const usuario = (await getFirestore().collection("usuarios").doc(uid).get()).data();
  if (!esOperadorAprobado(usuario)) {
    throw new HttpsError("permission-denied", "Tu cuenta de operador no está aprobada.");
  }
}

export async function exigirAdministrador(uid: string): Promise<void> {
  const usuario = (await getFirestore().collection("usuarios").doc(uid).get()).data();
  if (usuario?.rol !== "administrador") {
    throw new HttpsError("permission-denied", "Solo administrador");
  }
}
