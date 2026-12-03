// Tolerancia de espera en parada y no presentados (#111).

export const TOLERANCIA_PREDETERMINADA = 3;

export function toleranciaDeRuta(ruta: { toleranciaMinutos?: unknown } | undefined): number {
  const t = ruta?.toleranciaMinutos;
  return typeof t === "number" && t > 0 ? Math.trunc(t) : TOLERANCIA_PREDETERMINADA;
}

/**
 * Reservas que no abordaron en paradas que el autobús ya dejó atrás.
 * `paradasOrdenadas` son los ids por `orden`; `paradaActual` es el índice al
 * que llegó (al finalizar, el total de paradas).
 */
export function reservasNoPresentadas(
  paradasOrdenadas: string[],
  paradaActual: number,
  reservas: { id: string; paradaId?: unknown; estado?: unknown }[],
): string[] {
  const atras = new Set(paradasOrdenadas.slice(0, Math.max(0, paradaActual)));
  return reservas
    .filter((r) => r.estado === "reservada" && typeof r.paradaId === "string" && atras.has(r.paradaId))
    .map((r) => r.id);
}
