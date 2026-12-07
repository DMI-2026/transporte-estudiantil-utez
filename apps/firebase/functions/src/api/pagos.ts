// Endpoints de Pagos - Mercado Pago (schema canónico docs/05-datos.md)
import { onCall, onRequest, HttpsError } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import * as logger from "firebase-functions/logger";
import { getFirestore, FieldValue, Transaction } from "firebase-admin/firestore";
import { MercadoPagoService } from "../services/mercadopago";
import { PaymentPreferenceRequest, PaymentWebhookPayload } from "../models/pagos";
import {
  decidirPagoAprobado,
  esErrorTransitorio,
  limiteParaPagar,
  montoDeSalida,
  pagoOperador,
  precioDeParada,
  reglaDesde,
  puedeCrearPreferencia,
  reembolsoLiberaAsiento,
  resumirCobros,
  webhookPuedeCambiar,
} from "../utils/cobro";
import { exigirAdministrador, exigirOperadorAprobado } from "../utils/permisos";
import { COL, ROL } from "../constants";

const db = getFirestore();
/** Dominio al que vuelve el checkout (#158): `APP_URL` o el de Hosting del proyecto. */
function urlApp(): string {
  const configurada = process.env.APP_URL?.replace(/\/+$/, "");
  return configurada || `https://${process.env.GCLOUD_PROJECT ?? "utebus-4435b"}.web.app`;
}

let servicioMp: MercadoPagoService | null = null;

/** Se crea al primer uso para que, sin el token, las demás funciones carguen. */
function mp(): MercadoPagoService {
  servicioMp ??= new MercadoPagoService();
  return servicioMp;
}

/**
 * Crea preferencia de pago en Mercado Pago.
 * Cliente: FirebaseFunctions.instance.httpsCallable('crearPreferenciaPago')
 */
export const crearPreferenciaPago = onCall<PaymentPreferenceRequest>(
  async (request) => {
    const { reservaId, metodoPago } = request.data;
    const uid = request.auth?.uid;

    if (!uid) {
      throw new HttpsError("unauthenticated", "Usuario no autenticado");
    }

    const reservaSnap = await db.collection(COL.reservas).doc(reservaId).get();
    if (!reservaSnap.exists) {
      throw new HttpsError("not-found", "Reserva no encontrada");
    }
    const reserva = reservaSnap.data()!;
    if (reserva.estudianteId !== uid) {
      throw new HttpsError("permission-denied", "No autorizado para esta reserva");
    }
    if (reserva.estado !== "pendientePago") {
      throw new HttpsError("failed-precondition", "Esta reserva no tiene un pago pendiente");
    }

    // El monto lo decide el servidor; cualquier monto enviado por la app se ignora.
    const cobro = await calcularCobro(reserva.salidaId, reserva.paradaId);
    const monto = cobro.monto;

    // Un pago ya procesado no se vuelve a crear (#132).
    const pagoPrevio = await db.collection(COL.pagos).doc(reservaId).get();
    if (!puedeCrearPreferencia(pagoPrevio.data()?.estado)) {
      throw new HttpsError("failed-precondition", "Este pago ya se procesó.");
    }

    try {
      const preference = await mp().createPreference({
        externalReference: reservaId,
        amount: monto,
        backUrls: {
          success: `${urlApp()}/pago/exito?reserva=${reservaId}`,
          failure: `${urlApp()}/pago/fallo?reserva=${reservaId}`,
          pending: `${urlApp()}/pago/pendiente?reserva=${reservaId}`,
        },
      });

      await db.collection(COL.pagos).doc(reservaId).set({
        reservaId,
        salidaId: reserva.salidaId,
        estudianteId: uid,
        monto,
        pagoOperador: cobro.pagoOperador,
        moneda: "MXN",
        metodoPago,
        estado: "pendiente",
        proveedor: "mercadoPago",
        externalId: preference.id,
        mpPreferenceId: preference.id,
        mpInitPoint: preference.init_point,
        creadoEn: FieldValue.serverTimestamp(),
      });

      return { initPoint: preference.init_point, preferenceId: preference.id };
    } catch (error) {
      logger.error("Error creando preferencia MP", { error, reservaId });
      throw new HttpsError("internal", "Error procesando pago");
    }
  }
);

/**
 * Tarifa de una reserva con `config/tarifas` y la distancia de su parada a la
 * última parada de la ruta. Sin fórmula o sin ubicaciones usa el precio fijo.
 */
async function calcularCobro(
  salidaId: string,
  paradaId: unknown,
): Promise<{ monto: number; pagoOperador: number }> {
  const [salidaSnap, configSnap] = await Promise.all([
    db.collection(COL.salidas).doc(salidaId).get(),
    db.collection(COL.config).doc("tarifas").get(),
  ]);
  const salida = salidaSnap.data();
  const regla = reglaDesde(configSnap.data());
  let monto: number | null = null;
  if (regla && typeof salida?.rutaId === "string" && typeof paradaId === "string") {
    const paradas = await db
      .collection(COL.paradas)
      .where("rutaId", "==", salida.rutaId)
      .orderBy("orden")
      .get();
    monto = precioDeParada(
      regla,
      paradas.docs.map((d) => ({ id: d.id, ubicacion: d.data().ubicacion })),
      paradaId,
    );
  }
  const final = monto ?? montoDeSalida(salida);
  return { monto: final, pagoOperador: regla ? pagoOperador(regla, final) : 0 };
}

/**
 * Webhook público de Mercado Pago.
 * El cupo ya se descuenta al crear la reserva; aquí solo cambia el estado.
 */
export const mercadoPagoWebhook = onRequest(
  { cors: true, region: "us-central1" },
  async (request, response) => {
    const body = request.body as PaymentWebhookPayload | undefined;
    const type = typeof body?.type === "string"
      ? body.type
      : typeof request.query.type === "string"
        ? request.query.type
        : undefined;
    const dataId = typeof body?.data?.id === "string"
      ? body.data.id
      : typeof request.query["data.id"] === "string"
        ? request.query["data.id"]
        : undefined;
    const requestId = request.header("x-request-id");
    const signature = request.header("x-signature");
    const webhookSecret = process.env.MERCADOPAGO_WEBHOOK_SECRET;

    if (
      !webhookSecret ||
      !requestId ||
      !signature ||
      !dataId ||
      !MercadoPagoService.verifySignature(dataId, requestId, signature, webhookSecret)
    ) {
      response.status(401).json({ error: "Firma inválida" });
      return;
    }

    if (type !== "payment") {
      response.status(200).json({ received: true });
      return;
    }

    const paymentId = dataId;
    try {
      const payment = await mp().getPayment(paymentId);
      const reservaId = payment.external_reference;

      if (!reservaId) {
        response.status(200).json({ received: true });
        return;
      }

      await db.runTransaction(async (tx: Transaction) => {
        const pagoRef = db.collection(COL.pagos).doc(reservaId);
        const reservaRef = db.collection(COL.reservas).doc(reservaId);
        const pagoSnap = await tx.get(pagoRef);
        const reservaSnap = await tx.get(reservaRef);
        if (!pagoSnap.exists || !reservaSnap.exists) {
          throw new Error("Pago o reserva no encontrado");
        }

        const salidaId = reservaSnap.data()?.salidaId;
        if (typeof salidaId !== "string" || salidaId.length === 0) {
          throw new Error("Reserva sin salidaId");
        }
        const salidaRef = db.collection(COL.salidas).doc(salidaId);
        const pago = pagoSnap.data()!;
        const reserva = reservaSnap.data()!;

        // Solo un pago pendiente cambia; uno reembolsado no se re-aprueba (#132).
        if (!webhookPuedeCambiar(pago.estado)) return;

        if (payment.status === "approved") {
          const decision = decidirPagoAprobado(
            reserva.estado,
            pago.monto,
            payment.transaction_amount,
          );
          tx.update(pagoRef, {
            estado: "aprobado",
            mpPaymentId: paymentId,
            externalId: paymentId,
            montoPagado: payment.transaction_amount,
            aprobadoEn: FieldValue.serverTimestamp(),
            // Pagado pero sin asiento (vencida o monto incompleto): el admin reembolsa.
            requiereReembolso: decision === "montoIncorrecto" || decision === "reservaNoVigente",
          });
          if (decision === "confirmar") {
            tx.update(reservaRef, {
              estado: "reservada",
              actualizadoEn: FieldValue.serverTimestamp(),
            });
          } else if (decision !== "yaConfirmada") {
            logger.warn("Pago aprobado que no confirma la reserva", { reservaId, decision });
          }
        } else if (payment.status === "rejected" || payment.status === "cancelled") {
          tx.update(pagoRef, { estado: "rechazado", mpPaymentId: paymentId });
          if (reserva.estado === "pendientePago") {
            tx.update(reservaRef, {
              estado: "cancelada",
              actualizadoEn: FieldValue.serverTimestamp(),
            });
            tx.update(salidaRef, {
              asientosDisponibles: FieldValue.increment(1),
              actualizadoEn: FieldValue.serverTimestamp(),
            });
          }
        }
      });

      response.status(200).json({ received: true });
    } catch (error) {
      // Mercado Pago reintenta ante un 500; lo demás no se arregla reintentando.
      const transitorio = esErrorTransitorio(error);
      logger.error("Error en el webhook de Mercado Pago", { error, paymentId, transitorio });
      response.status(transitorio ? 500 : 200).json({ received: !transitorio });
    }
  }
);

/**
 * Reembolso de pago (solo administrador). Idempotente (#137): marca el pago
 * `reembolsando` en una transacción, pide el reembolso con la clave fija
 * `reembolso-{reservaId}` y solo después cancela la reserva y ajusta el cupo.
 */
export const reembolsarPago = onCall<{ reservaId: string; motivo: string }>(
  async (request) => {
    const { reservaId, motivo } = request.data;
    const uid = request.auth?.uid;

    if (!uid) throw new HttpsError("unauthenticated", "No autenticado");

    // Solo el administrador reembolsa (#126).
    await exigirAdministrador(uid);
    if (typeof reservaId !== "string" || !reservaId) {
      throw new HttpsError("invalid-argument", "Falta la reserva");
    }

    const pagoRef = db.collection(COL.pagos).doc(reservaId);
    const reservaRef = db.collection(COL.reservas).doc(reservaId);

    // 1. Tomar el pago: solo uno aprobado (o un reembolso que quedó a medias) sigue.
    const pago = await db.runTransaction(async (tx) => {
      const snap = await tx.get(pagoRef);
      const datos = snap.data();
      if (!datos) throw new HttpsError("not-found", "Pago no encontrado");
      if (datos.estado !== "aprobado" && datos.estado !== "reembolsando") {
        throw new HttpsError("failed-precondition", "Solo pagos aprobados se reembolsan");
      }
      if (!datos.mpPaymentId) throw new HttpsError("failed-precondition", "Pago sin datos de reembolso");
      tx.update(pagoRef, { estado: "reembolsando", reembolsoSolicitadoPor: uid });
      return datos;
    });

    // 2. Mercado Pago no repite el reembolso aunque se llame dos veces.
    try {
      await mp().createRefund(pago.mpPaymentId, undefined, `reembolso-${reservaId}`);
    } catch (error) {
      logger.error("Error reembolsando", { error, reservaId });
      await pagoRef.update({ estado: "aprobado" });
      throw new HttpsError("internal", "Error procesando reembolso");
    }

    // 3. Registrar el reembolso y regresar el asiento si la reserva estaba confirmada.
    await db.runTransaction(async (tx) => {
      const reserva = (await tx.get(reservaRef)).data();
      tx.update(pagoRef, {
        estado: "reembolsado",
        reembolsoEn: FieldValue.serverTimestamp(),
        motivoReembolso: motivo,
      });
      if (reserva && reembolsoLiberaAsiento(reserva.estado)) {
        tx.update(reservaRef, { estado: "cancelada", actualizadoEn: FieldValue.serverTimestamp() });
        tx.update(db.collection(COL.salidas).doc(reserva.salidaId), {
          asientosDisponibles: FieldValue.increment(1),
          actualizadoEn: FieldValue.serverTimestamp(),
        });
      }
    });
    return { success: true };
  }
);

/**
 * Cancela las reservas que siguen sin pagar después del tiempo límite y
 * regresa su asiento a la salida.
 */
export const vencerReservasSinPago = onSchedule("every 5 minutes", async () => {
  const vencidas = await db
    .collection(COL.reservas)
    .where("estado", "==", "pendientePago")
    .where("creadaEn", "<=", limiteParaPagar(new Date()))
    .limit(200)
    .get();

  for (const doc of vencidas.docs) {
    await db.runTransaction(async (tx: Transaction) => {
      const actual = await tx.get(doc.ref);
      const reserva = actual.data();
      if (!reserva || reserva.estado !== "pendientePago") return;
      tx.update(doc.ref, {
        estado: "cancelada",
        motivoCancelacion: "Pago no recibido a tiempo",
        actualizadoEn: FieldValue.serverTimestamp(),
      });
      if (typeof reserva.salidaId === "string" && reserva.salidaId.length > 0) {
        tx.update(db.collection(COL.salidas).doc(reserva.salidaId), {
          asientosDisponibles: FieldValue.increment(1),
          actualizadoEn: FieldValue.serverTimestamp(),
        });
      }
    });
  }
  if (!vencidas.empty) {
    logger.info("Reservas vencidas por falta de pago", { total: vencidas.size });
  }
});

function inicioDeSemana(ahora: Date): Date {
  return new Date(ahora.getTime() - 7 * 24 * 60 * 60 * 1000);
}

/**
 * Ganancias del operador en los últimos 7 días, por salida.
 * Cliente: httpsCallable('gananciasOperador').
 */
export const gananciasOperador = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "No autenticado");
  await exigirOperadorAprobado(uid);

  const salidas = await db
    .collection(COL.salidas)
    .where("operadorId", "==", uid)
    .where("fechaHoraSalida", ">=", inicioDeSemana(new Date()))
    .get();

  const porSalida = [];
  let total = 0;
  for (const s of salidas.docs) {
    const pagos = await db.collection(COL.pagos).where("salidaId", "==", s.id).get();
    const resumen = resumirCobros(pagos.docs.map((d) => d.data()));
    total += resumen.paraOperadores;
    porSalida.push({ salidaId: s.id, pasajeros: resumen.pagos, ganancia: resumen.paraOperadores });
  }
  return { total: Math.round(total * 100) / 100, porSalida };
});

/**
 * Ingresos del periodo para el administrador: cobrado, pagado a operadores y
 * comisión. Cliente: httpsCallable('resumenIngresos', { dias }).
 */
export const resumenIngresos = onCall<{ dias?: number }>(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "No autenticado");
  const usuario = await db.collection(COL.usuarios).doc(uid).get();
  if (usuario.data()?.rol !== ROL.administrador) {
    throw new HttpsError("permission-denied", "Solo administrador");
  }
  const dias = Math.min(Math.max(Math.trunc(request.data?.dias ?? 7), 1), 366);
  const desde = new Date(Date.now() - dias * 24 * 60 * 60 * 1000);
  const pagos = await db.collection(COL.pagos).where("aprobadoEn", ">=", desde).get();
  return { dias, ...resumirCobros(pagos.docs.map((d) => d.data())) };
});
