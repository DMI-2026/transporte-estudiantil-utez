// El operador justifica una alerta de su salida; el admin la puede cerrar (#116).
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { COL, ESTADO_SALIDA, ROL } from "../constants";

const db = getFirestore();

export const justificarAlerta = onCall<{ alertaId?: string; motivo?: string }>(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "No autenticado");
  const alertaId = request.data?.alertaId;
  const motivo = typeof request.data?.motivo === "string" ? request.data.motivo.trim() : "";
  if (typeof alertaId !== "string" || !alertaId) throw new HttpsError("invalid-argument", "Falta la alerta");
  if (motivo.length < 5) throw new HttpsError("invalid-argument", "Escribe el motivo.");

  const rol = (await db.collection(COL.usuarios).doc(uid).get()).data()?.rol;
  const alertaRef = db.collection(COL.alertas).doc(alertaId);
  await db.runTransaction(async (tx) => {
    const alerta = (await tx.get(alertaRef)).data();
    if (!alerta) throw new HttpsError("not-found", "Alerta no encontrada");
    if (alerta.operadorId !== uid && alerta.activadaPor !== uid && rol !== ROL.administrador) {
      throw new HttpsError("permission-denied", "No es tu alerta");
    }
    if (alerta.estado !== "abierta") throw new HttpsError("failed-precondition", "La alerta ya se atendió.");
    tx.update(alertaRef, {
      estado: rol === ROL.administrador ? "cerrada" : "justificada",
      motivo: motivo.slice(0, 200),
      atendidaPor: uid,
      atendidaEn: FieldValue.serverTimestamp(),
    });
    const salidaRef = db.collection(COL.salidas).doc(alerta.salidaId);
    const salida = (await tx.get(salidaRef)).data();
    if (salida?.alertaActiva?.id === alertaId) {
      tx.update(salidaRef, { alertaActiva: null, vigilancia: FieldValue.delete() });
    }
  });
  return { ok: true };
});

/** El operador responde "Estoy bien" tras una parada brusca (#120). */
export const confirmarBienestar = onCall<{ salidaId?: string }>(async (request) => {
  const uid = request.auth?.uid;
  const salidaId = request.data?.salidaId;
  if (!uid) throw new HttpsError("unauthenticated", "No autenticado");
  if (typeof salidaId !== "string" || !salidaId) throw new HttpsError("invalid-argument", "Falta la salida");
  const ref = db.collection(COL.salidas).doc(salidaId);
  const salida = (await ref.get()).data();
  if (!salida || salida.operadorId !== uid) throw new HttpsError("permission-denied", "No es tu salida");
  await ref.update({ verificacionBienestar: null });
  return { ok: true };
});

/** Fuerza mínima (en g) para tomar un golpe como posible choque. */
const FUERZA_MINIMA_G = 3;

/**
 * El teléfono del operador detectó un golpe fuerte (acelerómetro) en un viaje
 * en curso: se abre "¿Todo bien?" y, sin respuesta en un minuto, se alerta (#120).
 */
export const reportarImpacto = onCall<{ salidaId?: string; fuerzaG?: number }>(async (request) => {
  const uid = request.auth?.uid;
  const { salidaId, fuerzaG } = request.data ?? {};
  if (!uid) throw new HttpsError("unauthenticated", "No autenticado");
  if (typeof salidaId !== "string" || !salidaId) throw new HttpsError("invalid-argument", "Falta la salida");
  if (typeof fuerzaG !== "number" || !Number.isFinite(fuerzaG) || fuerzaG < FUERZA_MINIMA_G) {
    throw new HttpsError("invalid-argument", "Fuerza inválida");
  }
  const ref = db.collection(COL.salidas).doc(salidaId);
  const salida = (await ref.get()).data();
  if (!salida || salida.operadorId !== uid) throw new HttpsError("permission-denied", "No es tu salida");
  if (salida.estado !== ESTADO_SALIDA.enCurso) throw new HttpsError("failed-precondition", "La salida no está en curso");

  await db.collection(COL.eventosConduccion).add({
    tipo: "impacto",
    fuerzaG,
    salidaId,
    operadorId: uid,
    ubicacion: salida.ubicacionActual ?? null,
    creadoEn: FieldValue.serverTimestamp(),
  });
  if (!salida.verificacionBienestar) {
    await ref.update({ verificacionBienestar: { desde: FieldValue.serverTimestamp(), origen: "impacto" } });
  }
  return { ok: true };
});
