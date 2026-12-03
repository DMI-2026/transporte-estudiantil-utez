// Vigilancia de desvíos y detenciones con la ubicación del operador (#116).
import { onDocumentUpdated } from "firebase-functions/v2/firestore";
import { FieldValue, GeoPoint, getFirestore, Timestamp } from "firebase-admin/firestore";
import * as logger from "firebase-functions/logger";
import { decodificarPolyline, Punto, vigilar } from "../utils/desvio";
import { avisar, uidsAdministradores } from "../utils/avisos";

const db = getFirestore();

const TEXTOS = {
  desvio: { titulo: "Desvío de ruta", cuerpo: "El autobús se salió de su ruta." },
  detenido: { titulo: "Autobús detenido", cuerpo: "El autobús lleva más de 10 minutos detenido fuera de una parada." },
};

const aPunto = (g: GeoPoint): Punto => ({ lat: g.latitude, lng: g.longitude });

export const onUbicacionSalida = onDocumentUpdated("salidas/{salidaId}", async (event) => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (!before || !after || after.estado !== "enCurso") return;
  const posicion = after.ubicacionActual as GeoPoint | undefined;
  const anterior = before.ubicacionActual as GeoPoint | undefined;
  if (!posicion || (anterior && anterior.isEqual(posicion))) return;

  const salidaId = event.params.salidaId;
  const [rutaSnap, paradasSnap] = await Promise.all([
    db.collection("rutas").doc(after.rutaId).get(),
    db.collection("paradas").where("rutaId", "==", after.rutaId).orderBy("orden").get(),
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

  // Una alerta abierta no se repite.
  const tipo = resultado.alerta;
  if (tipo && !after.alertaActiva) {
    const alerta = await db.collection("alertas").add({
      tipo,
      salidaId,
      rutaId: after.rutaId,
      operadorId: after.operadorId,
      ubicacion: posicion,
      estado: "abierta",
      creadaEn: FieldValue.serverTimestamp(),
    });
    cambios.alertaActiva = { id: alerta.id, tipo };
    logger.warn("Alerta de seguridad", { salidaId, tipo, alertaId: alerta.id });

    const abordados = await db
      .collection("reservas")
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
  }
  await event.data!.after.ref.update(cambios);
});
