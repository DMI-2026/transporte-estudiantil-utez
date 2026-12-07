// Un reporte de tráfico o calle cerrada avisa del retraso a los pasajeros (#119).
import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { avisoDeRetraso } from "../utils/reportesViaje";
import { avisar } from "../utils/avisos";
import { COL } from "../constants";

const db = getFirestore();

export const onReporteDeViaje = onDocumentCreated("reportes/{reporteId}", async (event) => {
  const reporte = event.data?.data();
  if (!reporte) return;
  const aviso = avisoDeRetraso(reporte);
  if (!aviso) return;
  const salidaId = reporte.salidaId as string;

  await db.collection(COL.salidas).doc(salidaId).update({
    avisoRetraso: { texto: aviso, reporteId: event.params.reporteId, creadoEn: FieldValue.serverTimestamp() },
  });
  const reservas = await db
    .collection(COL.reservas)
    .where("salidaId", "==", salidaId)
    .where("estado", "in", ["reservada", "abordada"])
    .get();
  await avisar(
    reservas.docs.map((d) => d.data().estudianteId as string),
    aviso,
    "Tu autobús puede tardar más de lo previsto.",
    { tipo: "retraso", salidaId },
    { preferencia: "recordatoriosSalida" },
  );
});
