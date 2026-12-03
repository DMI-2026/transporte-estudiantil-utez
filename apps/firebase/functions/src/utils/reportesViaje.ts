// Reportes rápidos durante el viaje (#119).

export const TIPOS_RETRASO = ["trafico", "calleCerrada"];

export const TEXTO_RETRASO: Record<string, string> = {
  trafico: "Retraso por tráfico",
  calleCerrada: "Retraso por calle cerrada",
};

export function avisoDeRetraso(reporte: { tipo?: unknown; salidaId?: unknown }): string | null {
  if (typeof reporte.salidaId !== "string" || !reporte.salidaId) return null;
  return TIPOS_RETRASO.includes(String(reporte.tipo)) ? TEXTO_RETRASO[String(reporte.tipo)] : null;
}
