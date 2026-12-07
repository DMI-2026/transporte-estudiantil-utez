// Cálculo nocturno de KPIs (#121). El panel lee `kpis/{AAAA-MM-DD}`.
import { onSchedule } from "firebase-functions/v2/scheduler";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { calcularKpisDia, claveDia, rangoDia } from "../utils/kpis";
import { COL, ROL } from "../constants";

const db = getFirestore();

async function calcular(clave: string) {
  const { desde, hasta } = rangoDia(clave);
  const salidasSnap = await db
    .collection(COL.salidas)
    .where("fechaHoraSalida", ">=", desde)
    .where("fechaHoraSalida", "<", hasta)
    .get();
  const ids = salidasSnap.docs.map((d) => d.id);
  const porSalida = async (col: string) => {
    const docs: FirebaseFirestore.DocumentData[] = [];
    for (let i = 0; i < ids.length; i += 30) {
      const snap = await db.collection(col).where("salidaId", "in", ids.slice(i, i + 30)).get();
      docs.push(...snap.docs.map((d) => d.data()));
    }
    return docs;
  };
  const [reservas, pagos, alertas, reportes] = await Promise.all([
    porSalida("reservas"),
    porSalida("pagos"),
    db.collection(COL.alertas).where("creadaEn", ">=", desde).where("creadaEn", "<", hasta).get(),
    db.collection(COL.reportes).where("creadoEn", ">=", desde).where("creadoEn", "<", hasta).get(),
  ]);
  const kpis = calcularKpisDia({
    salidas: salidasSnap.docs.map((d) => {
      const s = d.data();
      return { ...s, fechaHoraSalida: s.fechaHoraSalida?.toDate?.(), iniciadaEn: s.iniciadaEn?.toDate?.() };
    }),
    reservas,
    pagos,
    alertas: alertas.docs.map((d) => d.data()),
    reportes: reportes.docs.map((d) => d.data()),
  });
  await db.collection(COL.kpis).doc(clave).set({ ...kpis, fecha: clave, calculadoEn: FieldValue.serverTimestamp() });
  return kpis;
}

/** Cada noche calcula el día anterior. */
export const calcularKpis = onSchedule({ schedule: "every day 01:00", timeZone: "America/Mexico_City" }, async () => {
  await calcular(claveDia(new Date(Date.now() - 24 * 60 * 60 * 1000)));
});

/** El admin recalcula un día (por ejemplo hoy) desde el panel. */
export const recalcularKpis = onCall<{ fecha?: string }>(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "No autenticado");
  const rol = (await db.collection(COL.usuarios).doc(uid).get()).data()?.rol;
  if (rol !== ROL.administrador) throw new HttpsError("permission-denied", "Solo administrador");
  const fecha = request.data?.fecha ?? claveDia(new Date());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) throw new HttpsError("invalid-argument", "Fecha inválida");
  return calcular(fecha);
});
