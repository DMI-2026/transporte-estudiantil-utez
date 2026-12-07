// Mantiene `asignable` y `vencimientos` de cada unidad (#124).
import { onDocumentWritten } from "firebase-functions/v2/firestore";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { getFirestore } from "firebase-admin/firestore";
import { evaluarUnidad, mismaEvaluacion } from "../utils/unidades";
import { avisar, uidsAdministradores } from "../utils/avisos";
import { COL } from "../constants";

const db = getFirestore();

async function recalcular(unidadId: string) {
  const ref = db.collection(COL.unidades).doc(unidadId);
  const unidad = (await ref.get()).data();
  if (!unidad) return null;
  const docs = await ref.collection(COL.documentos).get();
  const evaluacion = evaluarUnidad({
    estado: unidad.estado,
    documentos: docs.docs.map((d) => ({ tipo: d.id, vence: d.data().vence?.toDate?.() ?? null })),
    ahora: new Date(),
  });
  const guardada = { asignable: unidad.asignable, ...(unidad.vencimientos ?? {}) };
  if (!mismaEvaluacion(guardada, evaluacion)) {
    const { asignable, ...vencimientos } = evaluacion;
    await ref.update({ asignable, vencimientos });
  }
  return { unidad, evaluacion };
}

export const onUnidadEscrita = onDocumentWritten("unidades/{unidadId}", async (event) => {
  const antes = event.data?.before.data();
  const despues = event.data?.after.data();
  if (!despues) return;
  // Solo cuando cambia el estado o se crea; no por nuestra propia escritura.
  if (antes && antes.estado === despues.estado) return;
  await recalcular(event.params.unidadId);
});

export const onDocumentoUnidad = onDocumentWritten("unidades/{unidadId}/documentos/{tipo}", async (event) => {
  await recalcular(event.params.unidadId);
});

/** Cada mañana recalcula y avisa al admin lo vencido o por vencer en 30 días. */
export const revisarUnidades = onSchedule({ schedule: "every day 07:00", timeZone: "America/Mexico_City" }, async () => {
  const unidades = await db.collection(COL.unidades).where("estado", "in", ["activa", "enTaller"]).get();
  const avisos: string[] = [];
  for (const u of unidades.docs) {
    const r = await recalcular(u.id);
    if (!r) continue;
    const nombre = r.unidad.numeroEconomico ?? r.unidad.placas ?? u.id;
    if (r.evaluacion.vencidos.length) avisos.push(`${nombre}: vencido ${r.evaluacion.vencidos.join(", ")}`);
    if (r.evaluacion.porVencer.length) avisos.push(`${nombre}: vence pronto ${r.evaluacion.porVencer.join(", ")}`);
  }
  if (avisos.length) {
    await avisar(await uidsAdministradores(), "Documentos de unidades", avisos.slice(0, 5).join(" · "), {
      tipo: "unidades",
    });
  }
});
