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

/** Fórmula de `config/tarifas`; igual a `ReglaTarifa` de la app. */
export interface ReglaTarifa {
  base: number;
  costoKm: number;
  porcentajeOperador: number;
}

export function reglaDesde(data: Record<string, unknown> | undefined): ReglaTarifa | null {
  const { base, costoKm, porcentajeOperador } = data ?? {};
  if (typeof base !== "number" || typeof costoKm !== "number" || typeof porcentajeOperador !== "number") {
    return null;
  }
  if (base < 0 || costoKm < 0 || porcentajeOperador < 0 || porcentajeOperador > 1) return null;
  return { base, costoKm, porcentajeOperador };
}

/** Distancia en km entre dos coordenadas (haversine). */
export function distanciaKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function precioPorKm(regla: ReglaTarifa, km: number): number {
  return Math.round(regla.base + km * regla.costoKm);
}

export function pagoOperador(regla: ReglaTarifa, precio: number): number {
  return Math.round(precio * regla.porcentajeOperador * 100) / 100;
}

type Coordenada = { latitude: number; longitude: number };

/**
 * Tarifa desde la parada [paradaId] hasta la última parada de la ruta
 * (paradas ordenadas por `orden`); null si falta una ubicación.
 */
export function precioDeParada(
  regla: ReglaTarifa,
  paradas: { id: string; ubicacion?: Coordenada | null }[],
  paradaId: string,
): number | null {
  const destino = paradas[paradas.length - 1]?.ubicacion;
  const origen = paradas.find((p) => p.id === paradaId)?.ubicacion;
  if (!origen || !destino) return null;
  return precioPorKm(
    regla,
    distanciaKm(origen.latitude, origen.longitude, destino.latitude, destino.longitude),
  );
}

export interface ResumenCobros {
  pagos: number;
  cobrado: number;
  paraOperadores: number;
  comision: number;
}

/** Suma pagos aprobados que confirmaron su reserva. */
export function resumirCobros(
  pagos: { monto?: unknown; pagoOperador?: unknown; requiereReembolso?: unknown; estado?: unknown }[],
): ResumenCobros {
  const r: ResumenCobros = { pagos: 0, cobrado: 0, paraOperadores: 0, comision: 0 };
  for (const p of pagos) {
    if (p.estado !== "aprobado" || p.requiereReembolso === true || typeof p.monto !== "number") continue;
    const operador = typeof p.pagoOperador === "number" ? p.pagoOperador : 0;
    r.pagos += 1;
    r.cobrado += p.monto;
    r.paraOperadores += operador;
    r.comision += p.monto - operador;
  }
  const centavos = (n: number) => Math.round(n * 100) / 100;
  return { pagos: r.pagos, cobrado: centavos(r.cobrado), paraOperadores: centavos(r.paraOperadores), comision: centavos(r.comision) };
}

/** #132: solo se crea (o rehace) la preferencia de un pago que no existe o sigue pendiente. */
export function puedeCrearPreferencia(estadoPago: unknown): boolean {
  return estadoPago === undefined || estadoPago === null || estadoPago === "pendiente";
}

/** #132: el webhook solo cambia pagos pendientes; nunca revive uno reembolsado. */
export function webhookPuedeCambiar(estadoPago: unknown): boolean {
  return estadoPago === "pendiente";
}

/** #137: al reembolsar, solo una reserva confirmada sin usar regresa su asiento. */
export function reembolsoLiberaAsiento(estadoReserva: unknown): boolean {
  return estadoReserva === "reservada";
}

/** #138: errores de red o de Mercado Pago que conviene reintentar (responder 500). */
export function esErrorTransitorio(error: unknown): boolean {
  const e = error as { status?: unknown; code?: unknown; name?: unknown; message?: unknown } | null;
  if (!e) return false;
  if (typeof e.status === "number") return e.status >= 500 || e.status === 429;
  const texto = `${String(e.code ?? "")} ${String(e.name ?? "")} ${String(e.message ?? "")}`;
  return /ETIMEDOUT|ECONNRESET|ECONNREFUSED|EAI_AGAIN|AbortError|timeout|UNAVAILABLE|DEADLINE_EXCEEDED/i.test(texto);
}
