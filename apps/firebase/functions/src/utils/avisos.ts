// Envío de push a usuarios por uid (tokens en usuarios/{uid}/dispositivos).
import { getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";

export type PreferenciaNotificacion =
  | "recordatoriosSalida"
  | "avisosGenerales"
  | "estadoReportes";

export type TokensDeOptions = {
  /** Omite usuarios con esa preferencia en `false` (ausente = activo). */
  preferencia?: PreferenciaNotificacion;
};

export async function aceptaPush(
  uid: string,
  preferencia: PreferenciaNotificacion,
): Promise<boolean> {
  const snap = await getFirestore().collection("usuarios").doc(uid).get();
  const prefs = snap.data()?.preferenciasNotificacion as Record<string, unknown> | undefined;
  if (!prefs) return true;
  const valor = prefs[preferencia];
  return valor !== false;
}

export async function tokensDe(
  uids: Iterable<string>,
  options?: TokensDeOptions,
): Promise<string[]> {
  const db = getFirestore();
  const tokens: string[] = [];
  for (const uid of new Set(uids)) {
    if (
      options?.preferencia &&
      !(await aceptaPush(uid, options.preferencia))
    ) {
      continue;
    }
    const snap = await db.collection("usuarios").doc(uid).collection("dispositivos").get();
    for (const d of snap.docs) {
      const token = d.data().fcmToken ?? d.data().token;
      if (typeof token === "string" && token) tokens.push(token);
    }
  }
  return tokens;
}

export async function uidsAdministradores(): Promise<string[]> {
  const snap = await getFirestore().collection("usuarios").where("rol", "==", "administrador").get();
  return snap.docs.map((d) => d.id);
}

export type AvisarOptions = TokensDeOptions;

/** Envía en lotes de 500; un token inválido no corta el resto. */
export async function avisar(
  uids: Iterable<string>,
  titulo: string,
  cuerpo: string,
  datos: Record<string, string>,
  options?: AvisarOptions,
): Promise<void> {
  const tokens = await tokensDe(uids, options);
  for (let i = 0; i < tokens.length; i += 500) {
    await getMessaging().sendEachForMulticast({
      notification: { title: titulo, body: cuerpo },
      data: datos,
      tokens: tokens.slice(i, i + 500),
    });
  }
}