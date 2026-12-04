// Triggers de Firestore para colección salidas (schema canónico)
import { onDocumentCreated, onDocumentUpdated } from "firebase-functions/v2/firestore";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import * as logger from "firebase-functions/logger";
import { reservasNoPresentadas, toleranciaDeRuta } from "../utils/tolerancia";
import { getMessaging, MulticastMessage } from "firebase-admin/messaging";

const db = getFirestore();
const messaging = getMessaging();

export const onSalidaCreated = onDocumentCreated("salidas/{salidaId}", async (event) => {
  const salida = event.data?.data();
  if (!salida) return;

  const { operadorId, rutaId, fechaHoraSalida } = salida;
  if (typeof operadorId !== "string") return;

  const rutaSnap = await db.collection("rutas").doc(rutaId).get();
  const rutaNombre = rutaSnap.data()?.nombre || "desconocida";

  const tokensSnap = await db
    .collection("usuarios")
    .doc(operadorId)
    .collection("dispositivos")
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
    case "enCurso":
      title = "Salida iniciada";
      body = `La combi de la ruta ${rutaId} ya salió. Dirígete a tu parada.`;
      notifyPasajeros = true;
      break;
    case "finalizada":
      title = "Salida finalizada";
      body = `La ruta ${rutaId} llegó a su destino.`;
      notifyPasajeros = true;
      break;
    case "cancelada":
      title = "Salida cancelada";
      body = `La salida de la ruta ${rutaId} fue cancelada. Se reembolsará tu reserva.`;
      notifyPasajeros = true;
      break;
    default:
      return;
  }

  if (notifyPasajeros) {
    const reservasSnap = await db
      .collection("reservas")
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

    for (const userId of userIds) {
      const tokensSnap = await db
        .collection("usuarios")
        .doc(userId)
        .collection("dispositivos")
        .get();
      const tokens = tokensSnap.docs
        .map((doc) => doc.data().fcmToken ?? doc.data().token)
        .filter(Boolean);
      if (tokens.length === 0) continue;

      const message: MulticastMessage = {
        notification: { title, body },
        data: { salidaId, tipo: "salida_estado" },
        tokens,
      };
      await messaging.sendEachForMulticast(message);
    }
  }

  if (typeof operadorId === "string") {
    const opTokensSnap = await db
      .collection("usuarios")
      .doc(operadorId)
      .collection("dispositivos")
      .get();
    const opTokens = opTokensSnap.docs
      .map((doc) => doc.data().fcmToken ?? doc.data().token)
      .filter(Boolean);
    if (opTokens.length > 0) {
      const message: MulticastMessage = {
        notification: { title, body },
        data: { salidaId, tipo: "salida_estado_operador" },
        tokens: opTokens,
      };
      await messaging.sendEachForMulticast(message);
    }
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
  const finalizo = before.estado !== "finalizada" && after.estado === "finalizada";
  const avanzo = typeof after.paradaActual === "number" && after.paradaActual !== before.paradaActual;
  if (!finalizo && !avanzo) return;

  const salidaId = event.params.salidaId;
  const [rutaSnap, paradasSnap, reservasSnap] = await Promise.all([
    db.collection("rutas").doc(after.rutaId).get(),
    db.collection("paradas").where("rutaId", "==", after.rutaId).orderBy("orden").get(),
    db.collection("reservas").where("salidaId", "==", salidaId).get(),
  ]);
  const paradas = paradasSnap.docs.map((d) => d.id);
  const indice = finalizo ? paradas.length : after.paradaActual;
  const reservas = reservasSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

  const ausentes = reservasNoPresentadas(paradas, indice, reservas);
  if (ausentes.length > 0) {
    const batch = db.batch();
    for (const id of ausentes) {
      batch.update(db.collection("reservas").doc(id), {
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
  const tokens: string[] = [];
  for (const uid of new Set(estudiantes)) {
    const dispositivos = await db.collection("usuarios").doc(uid).collection("dispositivos").get();
    for (const d of dispositivos.docs) {
      const token = d.data().fcmToken ?? d.data().token;
      if (token) tokens.push(token);
    }
  }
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
