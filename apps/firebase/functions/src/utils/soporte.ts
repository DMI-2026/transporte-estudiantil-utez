// Casos de soporte (#122).

export const TIPOS_CASO: Record<string, string> = {
  ayuda: "Ayuda",
  reporteUnidad: "Unidad en mal estado",
  reporteOperador: "Reporte de operador",
  unidadDescompuesta: "Unidad descompuesta",
};

const ESTADOS_RESERVA_ACTIVOS = ["reservada", "abordada"];

/**
 * Solo el operador de la salida o un pasajero con reserva activa pueden
 * disparar el aviso de unidad descompuesta sobre esa salida.
 */
export function puedeAvisarUnidadDescompuesta(p: {
  creadoPor: string;
  salida?: { operadorId?: unknown } | null;
  estadoReserva?: unknown;
}): boolean {
  if (!p.salida) return false;
  if (p.salida.operadorId === p.creadoPor) return true;
  return ESTADOS_RESERVA_ACTIVOS.includes(String(p.estadoReserva ?? ""));
}

/** A quién avisar de un mensaje nuevo: al autor del caso o al personal. */
export function destinatariosDeMensaje(p: {
  autor: string;
  creadoPor: string;
  personal: string[];
}): string[] {
  if (p.autor === p.creadoPor) return p.personal.filter((u) => u !== p.autor);
  return [p.creadoPor];
}

export function correoValido(correo: unknown): correo is string {
  return typeof correo === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim());
}
