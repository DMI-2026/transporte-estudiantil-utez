// Envío de push a usuarios por uid (tokens en usuarios/{uid}/dispositivos).
import { getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";

export async function tokensDe(uids: Iterable<string>): Promise<string[]> {
  const db = getFirestore();
  const tokens: string[] = [];
  for (const uid of new Set(uids)) {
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

/** Envía en lotes de 500; un token inválido no corta el resto. */
export async function avisar(
  uids: Iterable<string>,
  titulo: string,
  cuerpo: string,
  datos: Record<string, string>,
): Promise<void> {
  const tokens = await tokensDe(uids);
  for (let i = 0; i < tokens.length; i += 500) {
    await getMessaging().sendEachForMulticast({
      notification: { title: titulo, body: cuerpo },
      data: datos,
      tokens: tokens.slice(i, i + 500),
    });
  }
}
