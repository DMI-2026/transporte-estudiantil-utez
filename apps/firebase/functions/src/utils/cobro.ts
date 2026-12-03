// Reglas de cobro de reservas. El monto nunca viene de la app.

/** Importe mientras no exista la tabla de tarifas (#112). */
export const TARIFA_PREDETERMINADA = 20;

/** Minutos que una reserva puede seguir sin pagar antes de cancelarse. */
export const MINUTOS_PARA_PAGAR = 10;

/** Monto que se cobra por una reserva de la salida dada. */
export function montoDeSalida(salida: { precio?: unknown } | undefined): number {
  const precio = salida?.precio;
  if (typeof precio === "number" && Number.isFinite(precio) && precio > 0) {
    return Math.round(precio * 100) / 100;
  }
  return TARIFA_PREDETERMINADA;
}

export type DecisionPagoAprobado =
  | "confirmar"
  | "yaConfirmada"
  | "montoIncorrecto"
  | "reservaNoVigente";

/**
 * Qué hacer cuando Mercado Pago avisa un pago aprobado.
 * Solo una reserva pendiente, pagada por el monto completo, se confirma.
 */
export function decidirPagoAprobado(
  estadoReserva: unknown,
  montoEsperado: unknown,
  montoPagado: unknown,
): DecisionPagoAprobado {
  if (estadoReserva === "reservada" || estadoReserva === "abordada") {
    return "yaConfirmada";
  }
  if (estadoReserva !== "pendientePago") return "reservaNoVigente";
  if (
    typeof montoEsperado !== "number" ||
    typeof montoPagado !== "number" ||
    montoPagado + 0.005 < montoEsperado
  ) {
    return "montoIncorrecto";
  }
  return "confirmar";
}

/** Momento a partir del cual una reserva creada sin pagar ya venció. */
export function limiteParaPagar(ahora: Date): Date {
  return new Date(ahora.getTime() - MINUTOS_PARA_PAGAR * 60 * 1000);
}
