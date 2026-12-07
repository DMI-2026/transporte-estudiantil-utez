// Endpoints de Administración - Verificación de cuentas y catálogo
import { onCall, HttpsError } from "firebase-functions/v2/https";
import * as logger from "firebase-functions/logger";
import { getFirestore, FieldValue, Query } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { documentosSinAprobar, estadoLicencia } from "../utils/expediente";
import { COL, ROL } from "../constants";

const db = getFirestore();
const auth = getAuth();

/**
 * Aprueba usuario pendiente (solo admin)
 */
export const aprobarUsuario = onCall<{ uid: string }>(
  async (request) => {
    const { uid } = request.data;
    const adminUid = request.auth?.uid;

    if (!adminUid) throw new HttpsError("unauthenticated", "No autenticado");
    if (typeof uid !== "string" || !uid) throw new HttpsError("invalid-argument", "Falta el usuario");

    // Verificar que el caller es admin
    const adminDoc = await db.collection(COL.usuarios).doc(adminUid).get();
    if (adminDoc.data()?.rol !== ROL.administrador) {
      throw new HttpsError("permission-denied", "Solo administradores");
    }

    const userSnap = await db.collection(COL.usuarios).doc(uid).get();
    if (!userSnap.exists) throw new HttpsError("not-found", "Usuario no encontrado");

    const userData = userSnap.data()!;
    if (userData.estadoVerificacion === "aprobada") {
      throw new HttpsError("already-exists", "Usuario ya aprobado");
    }

    // Un operador solo se aprueba con su expediente obligatorio aprobado (#114).
    if (userData.rol === ROL.operador) {
      const expediente = await db.collection(COL.usuarios).doc(uid).collection(COL.expediente).get();
      const faltan = documentosSinAprobar(expediente.docs.map((d) => ({ id: d.id, estado: d.data().estado })));
      if (faltan.length > 0) {
        throw new HttpsError(
          "failed-precondition",
          `Faltan documentos por aprobar: ${faltan.join(", ")}`,
        );
      }
    }

    // Actualizar Firestore + Custom Claims
    await db.collection(COL.usuarios).doc(uid).update({
      estadoVerificacion: "aprobada",
      aprobadoEn: FieldValue.serverTimestamp(),
      aprobadoPor: adminUid,
    });

    await auth.setCustomUserClaims(uid, { rol: userData.rol, verificado: true });

    logger.info("Usuario aprobado", { uid, adminUid });
    return { success: true };
  }
);

/**
 * Suspende o restablece el acceso de una cuenta (solo admin).
 * Suspender deshabilita la cuenta en Auth y cierra sus sesiones; las ya abiertas
 * dejan de renovarse (como mucho siguen valiendo lo que dure su token, ~1 h).
 */
export const cambiarAccesoUsuario = onCall<{ uid: string; suspendido: boolean; motivo?: string }>(
  async (request) => {
    const { uid, suspendido, motivo } = request.data ?? ({} as { uid?: string; suspendido?: boolean; motivo?: string });
    const adminUid = request.auth?.uid;

    if (!adminUid) throw new HttpsError("unauthenticated", "No autenticado");
    if (typeof uid !== "string" || !uid) throw new HttpsError("invalid-argument", "Falta el usuario");
    if (typeof suspendido !== "boolean") throw new HttpsError("invalid-argument", "Falta indicar si se suspende o se restablece");

    const adminDoc = await db.collection(COL.usuarios).doc(adminUid).get();
    if (adminDoc.data()?.rol !== ROL.administrador) {
      throw new HttpsError("permission-denied", "Solo administradores");
    }
    if (uid === adminUid) throw new HttpsError("failed-precondition", "No puedes suspender tu propia cuenta");

    const ref = db.collection(COL.usuarios).doc(uid);
    const snap = await ref.get();
    if (!snap.exists) throw new HttpsError("not-found", "Usuario no encontrado");
    if (snap.data()?.rol === ROL.administrador) {
      throw new HttpsError("failed-precondition", "Las cuentas de administración no se suspenden desde aquí");
    }

    const texto = typeof motivo === "string" ? motivo.trim().slice(0, 300) : "";
    if (suspendido && !texto) throw new HttpsError("invalid-argument", "Escribe el motivo de la suspensión");

    // Las cuentas sembradas solo existen en Firestore: sin usuario en Auth no hay nada que deshabilitar.
    try {
      await auth.updateUser(uid, { disabled: suspendido });
      if (suspendido) await auth.revokeRefreshTokens(uid);
    } catch (error) {
      if ((error as { code?: string }).code !== "auth/user-not-found") throw error;
    }

    await ref.update(
      suspendido
        ? { suspendido: true, motivoSuspension: texto, suspendidoEn: FieldValue.serverTimestamp(), suspendidoPor: adminUid }
        : {
            suspendido: false,
            motivoSuspension: FieldValue.delete(),
            suspendidoEn: FieldValue.delete(),
            suspendidoPor: FieldValue.delete(),
          },
    );

    logger.info(suspendido ? "Usuario suspendido" : "Acceso restablecido", { uid, adminUid });
    return { success: true };
  },
);

/**
 * Rechaza usuario pendiente (solo admin)
 */
export const rechazarUsuario = onCall<{ uid: string; motivo: string }>(
  async (request) => {
    const { uid } = request.data;
    const motivo = typeof request.data?.motivo === "string" ? request.data.motivo.trim() : "";
    const adminUid = request.auth?.uid;

    if (!adminUid) throw new HttpsError("unauthenticated", "No autenticado");

    const adminDoc = await db.collection(COL.usuarios).doc(adminUid).get();
    if (adminDoc.data()?.rol !== ROL.administrador) {
      throw new HttpsError("permission-denied", "Solo administradores");
    }

    // Validar entrada (#146): usuario existente y motivo razonable.
    if (typeof uid !== "string" || !uid) throw new HttpsError("invalid-argument", "Falta el usuario");
    if (motivo.length < 3 || motivo.length > 200) {
      throw new HttpsError("invalid-argument", "El motivo debe tener entre 3 y 200 caracteres");
    }
    const usuario = await db.collection(COL.usuarios).doc(uid).get();
    if (!usuario.exists) throw new HttpsError("not-found", "Usuario no encontrado");
    if (usuario.data()?.rol === ROL.administrador) {
      throw new HttpsError("failed-precondition", "No se rechaza a un administrador");
    }

    await db.collection(COL.usuarios).doc(uid).update({
      estadoVerificacion: "rechazada",
      rechazadoEn: FieldValue.serverTimestamp(),
      rechazadoPor: adminUid,
      motivoRechazo: motivo,
    });

    // Quitar custom claims
    await auth.setCustomUserClaims(uid, { verificado: false });

    logger.info("Usuario rechazado", { uid, adminUid, motivo });
    return { success: true };
  }
);

/**
 * Lista usuarios pendientes de verificación (paginado)
 */
export const listarPendientesVerificacion = onCall<{ limite?: number; cursor?: string }>(
  async (request) => {
    const adminUid = request.auth?.uid;
    if (!adminUid) throw new HttpsError("unauthenticated", "No autenticado");

    const adminDoc = await db.collection(COL.usuarios).doc(adminUid).get();
    if (adminDoc.data()?.rol !== ROL.administrador) {
      throw new HttpsError("permission-denied", "Solo administradores");
    }

    // Tope de lectura (#146): entre 1 y 100.
    const limiteBruto = Number(request.data?.limite ?? 20);
    const limite = Number.isFinite(limiteBruto) ? Math.min(Math.max(Math.trunc(limiteBruto), 1), 100) : 20;
    const cursor = typeof request.data?.cursor === "string" ? request.data.cursor : undefined;
    let query: Query = db
      .collection(COL.usuarios)
      .where("estadoVerificacion", "==", "pendiente")
      .orderBy("creadoEn", "desc")
      .limit(limite + 1);

    if (cursor) {
      const cursorDoc = await db.collection(COL.usuarios).doc(cursor).get();
      if (cursorDoc.exists) {
        query = query.startAfter(cursorDoc);
      }
    }

    const snap = await query.get();
    const usuarios = snap.docs.slice(0, limite).map((doc) => ({ uid: doc.id, ...doc.data() }));
    const nextCursor = snap.docs.length > limite ? snap.docs[limite].id : null;

    return { usuarios, nextCursor };
  }
);
/**
 * Cada día revisa la licencia de los operadores aprobados: si venció, la
 * cuenta vuelve a revisión y la licencia queda rechazada para que suba una
 * nueva. Las que vencen en 30 días se registran para avisar (#91).
 */
export const revisarLicencias = onSchedule("every day 06:00", async () => {
  const ahora = new Date();
  const operadores = await db
    .collection(COL.usuarios)
    .where("rol", "==", ROL.operador)
    .where("estadoVerificacion", "==", "aprobada")
    .get();

  for (const op of operadores.docs) {
    const licenciaRef = op.ref.collection(COL.expediente).doc("licencia");
    const licencia = (await licenciaRef.get()).data();
    const vence = licencia?.vence?.toDate?.() as Date | undefined;
    const estado = estadoLicencia(vence, ahora);
    if (estado === "porVencer") {
      logger.info("Licencia por vencer", { uid: op.id, vence });
      continue;
    }
    if (estado !== "vencida") continue;
    const batch = db.batch();
    batch.update(op.ref, {
      estadoVerificacion: "pendiente",
      actualizadoEn: FieldValue.serverTimestamp(),
    });
    batch.set(
      licenciaRef,
      { estado: "rechazado", motivo: "Licencia vencida. Sube la vigente." },
      { merge: true },
    );
    await batch.commit();
    await auth.setCustomUserClaims(op.id, { rol: "operador", verificado: false });
    logger.info("Operador suspendido por licencia vencida", { uid: op.id });
  }
});
