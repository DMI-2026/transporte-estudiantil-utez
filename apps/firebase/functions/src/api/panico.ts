// Botón de pánico (#118): alerta de máxima prioridad al administrador.
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { FieldValue, GeoPoint, getFirestore } from "firebase-admin/firestore";
import * as logger from "firebase-functions/logger";
import { rolDePanico, ubicacionValida } from "../utils/panico";
import { avisar, uidsAdministradores } from "../utils/avisos";
import { COL, ROL } from "../constants";

const db = getFirestore();

/**
 * Cliente: httpsCallable('activarPanico', { salidaId, ubicacion?: {lat, lng} }).
 * La app ya esperó 5 s sin cancelar. No llama al 911 (no hay API pública);
 * la app ofrece la llamada con un toque.
 */
export const activarPanico = onCall<{ salidaId?: string; ubicacion?: unknown }>(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "No autenticado");
  const salidaId = request.data?.salidaId;
  if (typeof salidaId !== "string" || !salidaId) throw new HttpsError("invalid-argument", "Falta la salida");

  const [salidaSnap, reservaSnap, usuarioSnap] = await Promise.all([
    db.collection(COL.salidas).doc(salidaId).get(),
    db.collection(COL.reservas).doc(`${salidaId}_${uid}`).get(),
    db.collection(COL.usuarios).doc(uid).get(),
  ]);
  const salida = salidaSnap.data();
  if (!salida) throw new HttpsError("not-found", "Salida no encontrada");
  const rol = rolDePanico({ uid, salida, estadoReserva: reservaSnap.data()?.estado });
  if (!rol) throw new HttpsError("failed-precondition", "El botón de pánico funciona durante un viaje en curso.");

  const enviada = ubicacionValida(request.data?.ubicacion);
  const ubicacion = enviada ? new GeoPoint(enviada.lat, enviada.lng) : salida.ubicacionActual ?? null;
  const usuario = usuarioSnap.data() ?? {};
  const alerta = await db.collection(COL.alertas).add({
    tipo: "panico",
    prioridad: "maxima",
    salidaId,
    rutaId: salida.rutaId,
    operadorId: salida.operadorId,
    activadaPor: uid,
    rol,
    nombre: usuario.nombreCompleto ?? usuario.email ?? "",
    telefono: usuario.telefono ?? "",
    contactoEmergencia: usuario.contactoEmergencia ?? null,
    ubicacion,
    estado: "abierta",
    creadaEn: FieldValue.serverTimestamp(),
  });
  logger.error("Botón de pánico", { salidaId, alertaId: alerta.id, rol });

  await avisar(
    await uidsAdministradores(),
    "PÁNICO en un viaje",
    `${rol === ROL.operador ? "El operador" : "Un pasajero"} activó el botón de pánico.`,
    { tipo: "alerta_panico", salidaId, alertaId: alerta.id },
  );
  return { alertaId: alerta.id };
});
