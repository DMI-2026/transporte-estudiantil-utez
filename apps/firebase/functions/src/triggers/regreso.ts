// Al terminar una salida se programa la de la ruta inversa (ida ↔ regreso).
import { onDocumentUpdated } from "firebase-functions/v2/firestore";
import { FieldValue, Timestamp, getFirestore } from "firebase-admin/firestore";
import * as logger from "firebase-functions/logger";
import { avisar, uidsAdministradores } from "../utils/avisos";
import {
  MotivoOmitido,
  SalidaAgenda,
  TEXTO_OMITIDO,
  VENTANA_CONFLICTO_MIN,
  dentroDeHorario,
  hayConflicto,
  horaDeRegreso,
} from "../utils/regreso";
import { COL, ESTADO_SALIDA, ROL } from "../constants";

const db = getFirestore();

async function omitir(salidaId: string, motivo: MotivoOmitido, rutaNombre: string) {
  await db.collection(COL.salidas).doc(salidaId).update({
    regresoAuto: { estado: "omitido", motivo, texto: TEXTO_OMITIDO[motivo], en: FieldValue.serverTimestamp() },
  });
  // Fuera de horario no es un problema: solo se registra. Lo demás sí se avisa.
  if (motivo === "fueraDeHorario" || motivo === "sinRutaInversa") return;
  await avisar(
    await uidsAdministradores(),
    "No se creó una salida de regreso",
    `${rutaNombre}: ${TEXTO_OMITIDO[motivo]}`,
    { tipo: "regreso_omitido", salidaId },
  ).catch((e) => logger.warn("No se pudo avisar del regreso omitido", e));
}

export const onSalidaFinalizadaCrearRegreso = onDocumentUpdated("salidas/{salidaId}", async (event) => {
  const antes = event.data?.before.data();
  const salida = event.data?.after.data();
  if (!antes || !salida) return;
  if (antes.estado === ESTADO_SALIDA.finalizada || salida.estado !== ESTADO_SALIDA.finalizada) return;
  if (salida.regresoAuto) return; // ya resuelto (reintentos del trigger)

  const salidaId = event.params.salidaId;
  const ruta = (await db.collection(COL.rutas).doc(salida.rutaId).get()).data();
  const rutaNombre = ruta?.nombre ?? salida.rutaId;
  const inversaId = ruta?.rutaInversaId;
  if (typeof inversaId !== "string" || !inversaId) return omitir(salidaId, "sinRutaInversa", rutaNombre);

  const terminoMs = (salida.finalizadaEn as Timestamp | undefined)?.toMillis?.() ?? Date.now();
  const salidaMs = horaDeRegreso(terminoMs);
  if (!dentroDeHorario(salidaMs)) return omitir(salidaId, "fueraDeHorario", rutaNombre);

  const { operadorId, unidadId } = salida;
  if (typeof operadorId !== "string" || typeof unidadId !== "string") {
    return omitir(salidaId, "sinUnidadNiOperador", rutaNombre);
  }

  const [operador, unidad, cercanas] = await Promise.all([
    db.collection(COL.usuarios).doc(operadorId).get(),
    db.collection(COL.unidades).doc(unidadId).get(),
    db
      .collection(COL.salidas)
      .where("fechaHoraSalida", ">", Timestamp.fromMillis(salidaMs - VENTANA_CONFLICTO_MIN * 60_000))
      .where("fechaHoraSalida", "<", Timestamp.fromMillis(salidaMs + VENTANA_CONFLICTO_MIN * 60_000))
      .get(),
  ]);
  const agenda: SalidaAgenda[] = cercanas.docs.map((d) => ({
    id: d.id,
    operadorId: d.data().operadorId,
    unidadId: d.data().unidadId,
    estado: d.data().estado,
    fechaMs: (d.data().fechaHoraSalida as Timestamp).toMillis(),
  }));

  const o = operador.data();
  const operadorLibre =
    o?.rol === ROL.operador &&
    o.estadoVerificacion === "aprobada" &&
    o.suspendido !== true &&
    !hayConflicto(agenda, "operadorId", operadorId, salidaMs, salidaId);
  if (!operadorLibre) return omitir(salidaId, "operadorNoDisponible", rutaNombre);

  const u = unidad.data();
  const unidadLibre = u?.asignable === true && !hayConflicto(agenda, "unidadId", unidadId, salidaMs, salidaId);
  if (!unidadLibre) return omitir(salidaId, "unidadNoDisponible", rutaNombre);

  const total = typeof u?.capacidad === "number" && u.capacidad > 0 ? u.capacidad : salida.asientosTotales;
  const nuevaId = `regreso-${salidaId}`;
  try {
    await db.collection(COL.salidas).doc(nuevaId).create({
      rutaId: inversaId,
      operadorId,
      operadorNombre: salida.operadorNombre ?? "",
      unidadId,
      unidad: salida.unidad ?? u?.numeroEconomico ?? "",
      fechaHoraSalida: Timestamp.fromMillis(salidaMs),
      asientosTotales: total,
      asientosDisponibles: total,
      estado: ESTADO_SALIDA.programada,
      creadaAutomaticamente: true,
      origenSalidaId: salidaId,
      actualizadoEn: FieldValue.serverTimestamp(),
    });
  } catch (e) {
    // Si ya existe (reintento) no pasa nada; cualquier otro error se reintenta.
    if ((e as { code?: number }).code !== 6) throw e;
  }
  await db.collection(COL.salidas).doc(salidaId).update({
    regresoAuto: { estado: "creado", salidaId: nuevaId, en: FieldValue.serverTimestamp() },
  });
});
