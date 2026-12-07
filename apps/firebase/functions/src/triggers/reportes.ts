// Triggers de reportes (schema canónico: reportadoPor)
import { onDocumentCreated, onDocumentUpdated } from "firebase-functions/v2/firestore";
import * as logger from "firebase-functions/logger";
import { getFirestore } from "firebase-admin/firestore";
import { getMessaging, MulticastMessage } from "firebase-admin/messaging";
import { avisar } from "../utils/avisos";
import { COL, ROL } from "../constants";

const db = getFirestore();
const messaging = getMessaging();

export const onReporteCreated = onDocumentCreated("reportes/{reporteId}", async (event) => {
  const reporte = event.data?.data();
  if (!reporte) return;

  const { tipo, reportadoPor, salidaId } = reporte;
  const reporteId = event.params.reporteId;

  const adminsSnap = await db
    .collection(COL.usuarios)
    .where("rol", "==", ROL.administrador)
    .get();
  const adminIds = adminsSnap.docs.map((doc) => doc.id);

  let operadorId: string | null = null;
  if (salidaId) {
    const salidaSnap = await db.collection(COL.salidas).doc(salidaId).get();
    operadorId = salidaSnap.data()?.operadorId ?? null;
  }

  const destinatarios = new Set([
    ...adminIds,
    ...(operadorId ? [operadorId] : []),
  ]);
  if (typeof reportadoPor === "string") {
    destinatarios.delete(reportadoPor);
  }

  const title = "Nuevo reporte";
  const body =
    typeof reporte.descripcion === "string" && reporte.descripcion.length > 100
      ? `${reporte.descripcion.slice(0, 100)}...`
      : (reporte.descripcion as string) || String(tipo ?? "incidencia");

  // Un token inválido ya no corta el envío al resto (#150).
  await avisar(destinatarios, title, body, {
    reporteId,
    tipo: String(tipo ?? ""),
    salidaId: salidaId || "",
  });

  logger.info("Notificación reporte enviada", {
    reporteId,
    destinatarios: destinatarios.size,
  });
});

export const onReporteUpdated = onDocumentUpdated("reportes/{reporteId}", async (event) => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (!before || !after) return;

  const { reportadoPor, estado } = after;
  const reporteId = event.params.reporteId;

  if (before.estado === "cerrado" && after.estado === "cerrado") return;
  if (estado !== "cerrado") return;
  if (typeof reportadoPor !== "string") return;

  const tokensSnap = await db
    .collection(COL.usuarios)
    .doc(reportadoPor)
    .collection(COL.dispositivos)
    .get();
  const tokens = tokensSnap.docs
    .map((doc) => doc.data().fcmToken ?? doc.data().token)
    .filter(Boolean);
  if (tokens.length === 0) return;

  const message: MulticastMessage = {
    notification: {
      title: "Tu reporte fue atendido",
      body: "El equipo revisó tu reporte",
    },
    data: { reporteId, tipo: "reporte_resuelto" },
    tokens,
  };

  await messaging.sendEachForMulticast(message);
});
