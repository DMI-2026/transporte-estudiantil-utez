// Validación de la llegada a una parada (#115).
import { distanciaKm } from "./cobro";

/** Radio del servidor: 100 m de la app más margen por error del GPS. */
export const RADIO_LLEGADA_METROS = 150;

/** Una ubicación más vieja que esto no sirve para validar la llegada. */
export const UBICACION_VIGENTE_MS = 2 * 60 * 1000;

type Punto = { latitude: number; longitude: number };

export type EvaluacionLlegada =
  | { ok: true; manual: boolean }
  | { ok: false; motivo: string };

export function evaluarLlegada(p: {
  ubicacion?: Punto | null;
  ubicacionEn?: Date | null;
  parada?: Punto | null;
  ahora: Date;
  motivoManual?: unknown;
}): EvaluacionLlegada {
  if (typeof p.motivoManual === "string" && p.motivoManual.trim().length > 0) {
    if (p.motivoManual.trim().length < 5) {
      return { ok: false, motivo: "Describe el motivo de la llegada sin GPS." };
    }
    return { ok: true, manual: true };
  }
  // Parada sin coordenadas: no hay contra qué validar.
  if (!p.parada) return { ok: true, manual: false };
  if (!p.ubicacion || !p.ubicacionEn || p.ahora.getTime() - p.ubicacionEn.getTime() > UBICACION_VIGENTE_MS) {
    return { ok: false, motivo: "No tenemos tu ubicación reciente. Revisa el GPS." };
  }
  const metros =
    distanciaKm(p.ubicacion.latitude, p.ubicacion.longitude, p.parada.latitude, p.parada.longitude) * 1000;
  if (metros > RADIO_LLEGADA_METROS) {
    return { ok: false, motivo: `Estás a ${Math.round(metros)} m de la parada.` };
  }
  return { ok: true, manual: false };
}
