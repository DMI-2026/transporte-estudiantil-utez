// Envío de push a usuarios por uid (tokens en usuarios/{uid}/dispositivos).
import { DocumentReference, getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import * as logger from "firebase-functions/logger";
import { COL, ROL } from "../constants";

type Destino = { token: string; ref: DocumentReference };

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
  const snap = await getFirestore().collection(COL.usuarios).doc(uid).get();
  const prefs = snap.data()?.preferenciasNotificacion as Record<string, unknown> | undefined;
  if (!prefs) return true;
  return prefs[preferencia] !== false;
}

/** Códigos de FCM que indican un token que ya no sirve. */
const TOKEN_MUERTO = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
]);

export function esTokenMuerto(codigo: unknown): boolean {
  return typeof codigo === "string" && TOKEN_MUERTO.has(codigo);
}

async function destinosDe(
  uids: Iterable<string>,
  options?: TokensDeOptions,
): Promise<Destino[]> {
  const db = getFirestore();
  const destinos: Destino[] = [];
  for (const uid of new Set(uids)) {
    if (typeof uid !== "string" || !uid) continue;
    if (options?.preferencia && !(await aceptaPush(uid, options.preferencia))) continue;
    const snap = await db.collection(COL.usuarios).doc(uid).collection(COL.dispositivos).get();
    for (const d of snap.docs) {
      const token = d.data().fcmToken ?? d.data().token;
      if (typeof token === "string" && token) destinos.push({ token, ref: d.ref });
    }
  }
  return destinos;
}

export async function tokensDe(
  uids: Iterable<string>,
  options?: TokensDeOptions,
): Promise<string[]> {
  return (await destinosDe(uids, options)).map((d) => d.token);
}

export async function uidsAdministradores(): Promise<string[]> {
  const snap = await getFirestore().collection(COL.usuarios).where("rol", "==", ROL.administrador).get();
  return snap.docs.map((d) => d.id);
}

export type AvisarOptions = TokensDeOptions;

/**
 * Envía en lotes de 500. Un lote o un token que falla no corta el resto
 * (#150); los tokens que FCM da por muertos se borran.
 */
export async function avisar(
  uids: Iterable<string>,
  titulo: string,
  cuerpo: string,
  datos: Record<string, string>,
  options?: AvisarOptions,
): Promise<void> {
  const destinos = await destinosDe(uids, options);
  const lotes: Destino[][] = [];
  for (let i = 0; i < destinos.length; i += 500) lotes.push(destinos.slice(i, i + 500));

  const resultados = await Promise.allSettled(
    lotes.map((lote) =>
      getMessaging().sendEachForMulticast({
        notification: { title: titulo, body: cuerpo },
        data: datos,
        tokens: lote.map((d) => d.token),
      }),
    ),
  );

  const muertos: DocumentReference[] = [];
  resultados.forEach((r, i) => {
    if (r.status === "rejected") {
      logger.error("Falló un lote de push", { error: r.reason, tipo: datos.tipo });
      return;
    }
    r.value.responses.forEach((resp, j) => {
      if (!resp.success && esTokenMuerto(resp.error?.code)) muertos.push(lotes[i][j].ref);
    });
  });
  await Promise.allSettled(muertos.map((ref) => ref.delete()));
  if (muertos.length) logger.info("Tokens de push borrados", { total: muertos.length });
}
