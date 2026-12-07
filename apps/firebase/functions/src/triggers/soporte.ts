// Avisos de casos de soporte y unidad descompuesta (#122).
import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { avisar } from "../utils/avisos";
import {
  destinatariosDeMensaje,
  puedeAvisarUnidadDescompuesta,
  TIPOS_CASO,
} from "../utils/soporte";
import { COL } from "../constants";

const db = getFirestore();

async function personal(): Promise<string[]> {
  const snap = await db.collection(COL.usuarios).where("rol", "in", ["administrador", "soporte"]).get();
  return snap.docs.map((d) => d.id);
}

export const onCasoCreado = onDocumentCreated("casos/{casoId}", async (event) => {
  const caso = event.data?.data();
  if (!caso) return;
  const casoId = event.params.casoId;
  const tipo = TIPOS_CASO[caso.tipo] ?? "Caso";
  await avisar(await personal(), `Nuevo caso: ${tipo}`, String(caso.asunto ?? ""), { tipo: "caso", casoId });

  if (caso.tipo === "unidadDescompuesta" && typeof caso.salidaId === "string") {
    const creadoPor = String(caso.creadoPor ?? "");
    const salidaSnap = await db.collection(COL.salidas).doc(caso.salidaId).get();
    const reservaSnap = await db.collection(COL.reservas).doc(`${caso.salidaId}_${creadoPor}`).get();
    if (
      !puedeAvisarUnidadDescompuesta({
        creadoPor,
        salida: salidaSnap.data() ?? null,
        estadoReserva: reservaSnap.data()?.estado,
      })
    ) {
      return;
    }
    await db.collection(COL.salidas).doc(caso.salidaId).update({
      avisoRetraso: { texto: "Unidad descompuesta", casoId, creadoEn: FieldValue.serverTimestamp() },
    });
    const reservas = await db
      .collection(COL.reservas)
      .where("salidaId", "==", caso.salidaId)
      .where("estado", "in", ["reservada", "abordada"])
      .get();
    await avisar(
      reservas.docs.map((d) => d.data().estudianteId as string),
      "Unidad descompuesta",
      "Soporte está gestionando otra unidad. Te avisaremos la nueva hora.",
      { tipo: "retraso", salidaId: caso.salidaId },
    );
  }
});

export const onMensajeCaso = onDocumentCreated("casos/{casoId}/mensajes/{mensajeId}", async (event) => {
  const mensaje = event.data?.data();
  if (!mensaje) return;
  const casoRef = db.collection(COL.casos).doc(event.params.casoId);
  const caso = (await casoRef.get()).data();
  if (!caso) return;
  const texto = String(mensaje.texto ?? "").slice(0, 120);
  await casoRef.update({ ultimoMensaje: texto, actualizadoEn: FieldValue.serverTimestamp() });
  const destino = destinatariosDeMensaje({
    autor: String(mensaje.autor),
    creadoPor: String(caso.creadoPor),
    personal: await personal(),
  });
  await avisar(destino, "Nuevo mensaje de soporte", texto, { tipo: "caso", casoId: event.params.casoId });
});
