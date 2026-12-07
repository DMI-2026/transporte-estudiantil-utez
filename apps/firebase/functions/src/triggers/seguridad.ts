// Vigilancia de desvíos y detenciones con la ubicación del operador (#116).
import { onDocumentUpdated } from "firebase-functions/v2/firestore";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { FieldValue, GeoPoint, getFirestore, Timestamp } from "firebase-admin/firestore";
import * as logger from "firebase-functions/logger";
import { decodificarPolyline, distanciaMetros, Punto, RADIO_PARADA_METROS, vigilar } from "../utils/desvio";
import { evaluarConduccion, LIMITE_VELOCIDAD_KMH, TIEMPO_RESPUESTA_MS } from "../utils/conduccion";
import { avisar, uidsAdministradores } from "../utils/avisos";
import { COL, ESTADO_SALIDA } from "../constants";

const db = getFirestore();

const TEXTOS = {
  desvio: { titulo: "Desvío de ruta", cuerpo: "El autobús se salió de su ruta." },
  detenido: { titulo: "Autobús detenido", cuerpo: "El autobús lleva más de 10 minutos detenido fuera de una parada." },
  posibleAccidente: {
    titulo: "Posible accidente",
    cuerpo: "El autobús se detuvo de golpe y el operador no respondió.",
  },
};

const aPunto = (g: GeoPoint): Punto => ({ lat: g.latitude, lng: g.longitude });

/** Crea la alerta y avisa a administradores y a quienes ya abordaron. */
async function abrirAlerta(
  salidaId: string,
  salida: FirebaseFirestore.DocumentData,
  posicion: GeoPoint,
  tipo: keyof typeof TEXTOS,
) {
  const alerta = await db.collection(COL.alertas).add({
    tipo,
    salidaId,
    rutaId: salida.rutaId,
    operadorId: salida.operadorId,
    ubicacion: posicion,
    estado: "abierta",
    creadaEn: FieldValue.serverTimestamp(),
  });
  logger.warn("Alerta de seguridad", { salidaId, tipo, alertaId: alerta.id });

  const abordados = await db
    .collection(COL.reservas)
    .where("salidaId", "==", salidaId)
    .where("estado", "==", "abordada")
    .get();
  const destinatarios = [
    ...(await uidsAdministradores()),
    ...abordados.docs.map((d) => d.data().estudianteId as string),
  ];
  await avisar(destinatarios, TEXTOS[tipo].titulo, TEXTOS[tipo].cuerpo, {
    tipo: `alerta_${tipo}`,
    salidaId,
    alertaId: alerta.id,
  });
  return alerta;
}

/**
 * Un impacto detectado por el teléfono abre la pregunta "¿Todo bien?" aunque
 * el GPS no haya cambiado; si nadie responde, esta tarea la vence (el
 * disparador de ubicación solo corre cuando la posición cambia).
 */
export const vencerVerificacionesBienestar = onSchedule("every 1 minutes", async () => {
  const limite = Timestamp.fromMillis(Date.now() - TIEMPO_RESPUESTA_MS);
  const vencidas = await db.collection(COL.salidas).where("verificacionBienestar.desde", "<=", limite).get();
  for (const doc of vencidas.docs) {
    const salida = doc.data();
    if (salida.estado !== ESTADO_SALIDA.enCurso) continue;
    const posicion = (salida.ubicacionActual as GeoPoint | undefined) ?? new GeoPoint(0, 0);
    const alerta = await abrirAlerta(doc.id, salida, posicion, "posibleAccidente");
    await doc.ref.update({ verificacionBienestar: null, alertaActiva: { id: alerta.id, tipo: "posibleAccidente" } });
  }
});

export const onUbicacionSalida = onDocumentUpdated("salidas/{salidaId}", async (event) => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (!before || !after || after.estado !== ESTADO_SALIDA.enCurso) return;
  const posicion = after.ubicacionActual as GeoPoint | undefined;
  const anterior = before.ubicacionActual as GeoPoint | undefined;
  if (!posicion || (anterior && anterior.isEqual(posicion))) return;

  const salidaId = event.params.salidaId;
  const [rutaSnap, paradasSnap] = await Promise.all([
    db.collection(COL.rutas).doc(after.rutaId).get(),
    db.collection(COL.paradas).where("rutaId", "==", after.rutaId).orderBy("orden").get(),
  ]);
  const paradas = paradasSnap.docs
    .map((d) => d.data().ubicacion as GeoPoint | undefined)
    .filter((g): g is GeoPoint => !!g)
    .map(aPunto);
  const codificada = rutaSnap.data()?.polyline;
  const trazo = typeof codificada === "string" && codificada ? decodificarPolyline(codificada) : [];

  const v = after.vigilancia ?? {};
  const ms = (t: unknown) => (t instanceof Timestamp ? t.toMillis() : null);
  const resultado = vigilar({
    posicion: aPunto(posicion),
    ahora: Date.now(),
    linea: trazo.length > 1 ? trazo : paradas,
    conTrazo: trazo.length > 1,
    paradas,
    previo: {
      fueraDesde: ms(v.fueraDesde),
      detenidoDesde: ms(v.detenidoDesde),
      ultimaPosicion: v.ultimaPosicion ? aPunto(v.ultimaPosicion) : null,
      ultimaPosicionEn: ms(v.ultimaPosicionEn),
    },
  });
  const e = resultado.estado;
  const ts = (n: number | null) => (n === null ? null : Timestamp.fromMillis(n));
  const cambios: Record<string, unknown> = {
    vigilancia: {
      fueraDesde: ts(e.fueraDesde),
      detenidoDesde: ts(e.detenidoDesde),
      ultimaPosicion: e.ultimaPosicion ? new GeoPoint(e.ultimaPosicion.lat, e.ultimaPosicion.lng) : null,
      ultimaPosicionEn: ts(e.ultimaPosicionEn),
    },
  };

  // Velocidad y posible accidente (#120).
  const c = after.conduccion ?? {};
  const config = (await db.collection(COL.config).doc("seguridad").get()).data();
  const limite = typeof config?.limiteVelocidadKmh === "number" ? config.limiteVelocidadKmh : LIMITE_VELOCIDAD_KMH;
  const velocidad = typeof after.velocidadKmh === "number" ? after.velocidadKmh : null;
  const conduccion = evaluarConduccion({
    velocidad,
    ahora: Date.now(),
    enParada: paradas.some((s) => distanciaMetros(s, aPunto(posicion)) <= RADIO_PARADA_METROS),
    limite,
    previo: {
      excesoDesde: ms(c.excesoDesde),
      excesoAvisado: c.excesoAvisado === true,
      ultimaVelocidad: typeof c.ultimaVelocidad === "number" ? c.ultimaVelocidad : null,
      verificacionDesde: after.verificacionBienestar ? ms(after.verificacionBienestar.desde) : null,
    },
  });
  cambios.conduccion = {
    excesoDesde: ts(conduccion.estado.excesoDesde),
    excesoAvisado: conduccion.estado.excesoAvisado,
    ultimaVelocidad: conduccion.estado.ultimaVelocidad,
  };
  if (conduccion.exceso) {
    await db.collection(COL.eventosConduccion).add({
      tipo: "exceso",
      velocidadKmh: velocidad,
      limiteKmh: limite,
      salidaId,
      operadorId: after.operadorId,
      ubicacion: posicion,
      creadoEn: FieldValue.serverTimestamp(),
    });
    await avisar([after.operadorId], "Reduce la velocidad", `Vas a más de ${limite} km/h.`, {
      tipo: "exceso_velocidad",
      salidaId,
    });
  }
  if (conduccion.pedirVerificacion) {
    cambios.verificacionBienestar = { desde: ts(conduccion.estado.verificacionDesde) };
    await avisar([after.operadorId], "¿Todo bien?", "Detectamos una parada brusca. Confirma en la app.", {
      tipo: "verificar_bienestar",
      salidaId,
    });
  }

  // Una alerta abierta no se repite.
  let tipo: keyof typeof TEXTOS | null = resultado.alerta;
  if (conduccion.posibleAccidente) {
    tipo = "posibleAccidente";
    cambios.verificacionBienestar = null;
  }
  // Un posible accidente se alerta aunque haya otra alerta abierta.
  if (tipo && (!after.alertaActiva || tipo === "posibleAccidente")) {
    const alerta = await abrirAlerta(salidaId, after, posicion, tipo);
    cambios.alertaActiva = { id: alerta.id, tipo };
  }
  await event.data!.after.ref.update(cambios);
});
