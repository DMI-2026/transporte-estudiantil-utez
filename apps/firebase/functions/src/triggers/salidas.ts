// Triggers de Firestore para colección salidas (schema canónico)
import { onDocumentCreated, onDocumentUpdated } from "firebase-functions/v2/firestore";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import * as logger from "firebase-functions/logger";
import { reservasNoPresentadas, toleranciaDeRuta } from "../utils/tolerancia";
import { avisar } from "../utils/avisos";
import { getMessaging, MulticastMessage } from "firebase-admin/messaging";
import { tokensDe } from "../utils/avisos";
import { COL, ESTADO_SALIDA } from "../constants";

const db = getFirestore();
const messaging = getMessaging();

export const onSalidaCreated = onDocumentCreated("salidas/{salidaId}", async (event) => {
  const salida = event.data?.data();
  if (!salida) return;

  const { operadorId, rutaId, fechaHoraSalida } = salida;
  if (typeof operadorId !== "string") return;

  const rutaSnap = await db.collection(COL.rutas).doc(rutaId).get();
  const rutaNombre = rutaSnap.data()?.nombre || "desconocida";

  const tokensSnap = await db
    .collection(COL.usuarios)
    .doc(operadorId)
    .collection(COL.dispositivos)
    .get();
  const tokens = tokensSnap.docs
    .map((doc) => doc.data().fcmToken ?? doc.data().token)
    .filter(Boolean);

  const fechaMs =
    fechaHoraSalida && typeof fechaHoraSalida.seconds === "number"
      ? fechaHoraSalida.seconds * 1000
      : Date.now();

  if (tokens.length > 0) {
    const message: MulticastMessage = {
      notification: {
        title: "Nueva salida asignada",
        body: `Te asignaron la salida ${rutaNombre} para ${new Date(fechaMs).toLocaleString()}`,
      },
      data: { salidaId: event.params.salidaId, tipo: "salida_asignada" },
      tokens,
    };
    await messaging.sendEachForMulticast(message);
  }
});

export const onSalidaUpdated = onDocumentUpdated("salidas/{salidaId}", async (event) => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (!before || !after) return;

  const { operadorId, rutaId } = after;
  const salidaId = event.params.salidaId;

  if (before.estado === after.estado) return;

  let title = "";
  let body = "";
  let notifyPasajeros = false;

  switch (after.estado) {
    case ESTADO_SALIDA.enCurso:
      title = "Salida iniciada";
      body = `La combi de la ruta ${rutaId} ya salió. Dirígete a tu parada.`;
      notifyPasajeros = true;
      break;
    case ESTADO_SALIDA.finalizada:
      title = "Salida finalizada";
      body = `La ruta ${rutaId} llegó a su destino.`;
      notifyPasajeros = true;
      break;
    case ESTADO_SALIDA.cancelada:
      title = "Salida cancelada";
      body = `La salida de la ruta ${rutaId} fue cancelada. Se reembolsará tu reserva.`;
      notifyPasajeros = true;
      break;
    default:
      return;
  }

  if (notifyPasajeros) {
    const reservasSnap = await db
      .collection(COL.reservas)
      .where("salidaId", "==", salidaId)
      .where("estado", "==", "reservada")
      .get();

    const userIds = [
      ...new Set(
        reservasSnap.docs
          .map((doc) => doc.data().estudianteId)
          .filter((id): id is string => typeof id === "string"),
      ),
    ];

    // Un token inválido ya no corta el envío al resto (#150).
    await avisar(userIds, title, body, { salidaId, tipo: "salida_estado" }, {
      preferencia: "recordatoriosSalida",
    });
  }

  if (typeof operadorId === "string") {
    await avisar([operadorId], title, body, { salidaId, tipo: "salida_estado_operador" });
  }
});

/**
 * Al llegar a una parada (o finalizar), las reservas de paradas que ya quedaron
 * atrás sin abordar pasan a `noShow`, y se avisa a quienes suben en la nueva
 * parada cuánto los espera el autobús (#111).
 */
export const onParadaAvanzada = onDocumentUpdated("salidas/{salidaId}", async (event) => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (!before || !after) return;
  const finalizo = before.estado !== ESTADO_SALIDA.finalizada && after.estado === ESTADO_SALIDA.finalizada;
  const avanzo = typeof after.paradaActual === "number" && after.paradaActual !== before.paradaActual;
  if (!finalizo && !avanzo) return;

  const salidaId = event.params.salidaId;
  const [rutaSnap, paradasSnap, reservasSnap] = await Promise.all([
    db.collection(COL.rutas).doc(after.rutaId).get(),
    db.collection(COL.paradas).where("rutaId", "==", after.rutaId).orderBy("orden").get(),
    db.collection(COL.reservas).where("salidaId", "==", salidaId).get(),
  ]);
  const paradas = paradasSnap.docs.map((d) => d.id);
  const indice = finalizo ? paradas.length : after.paradaActual;
  const reservas = reservasSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

  const ausentes = reservasNoPresentadas(paradas, indice, reservas);
  if (ausentes.length > 0) {
    const batch = db.batch();
    for (const id of ausentes) {
      batch.update(db.collection(COL.reservas).doc(id), {
        estado: "noShow",
        actualizadoEn: FieldValue.serverTimestamp(),
      });
    }
    await batch.commit();
    logger.info("Reservas sin presentarse", { salidaId, total: ausentes.length });
  }

  if (finalizo) return;
  const paradaId = paradas[indice];
  const espera = toleranciaDeRuta(rutaSnap.data());
  const estudiantes = reservas
    .filter((r) => (r as { paradaId?: unknown }).paradaId === paradaId && (r as { estado?: unknown }).estado === "reservada")
    .map((r) => (r as { estudianteId?: unknown }).estudianteId)
    .filter((uid): uid is string => typeof uid === "string");
  const tokens = await tokensDe(estudiantes, {
    preferencia: "recordatoriosSalida",
  });
  if (tokens.length > 0) {
    await messaging.sendEachForMulticast({
      notification: {
        title: "Tu autobús llegó",
        body: `Te espera ${espera} minutos en tu parada.`,
      },
      data: { salidaId, tipo: "llegada_parada" },
      tokens,
    });
  }
});
