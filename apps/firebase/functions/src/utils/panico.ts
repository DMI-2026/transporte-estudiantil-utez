import { ESTADO_SALIDA } from "../constants";
// Botón de pánico (#118).

export const ESTADOS_RESERVA_PANICO = ["reservada", "abordada"];

/** Quién puede activar el pánico en una salida. */
export function rolDePanico(p: {
  uid: string;
  salida: { operadorId?: unknown; estado?: unknown };
  estadoReserva?: unknown;
}): "operador" | "estudiante" | null {
  if (p.salida.estado !== ESTADO_SALIDA.enCurso) return null;
  if (p.salida.operadorId === p.uid) return "operador";
  if (ESTADOS_RESERVA_PANICO.includes(String(p.estadoReserva))) return "estudiante";
  return null;
}

/** Coordenada enviada por la app, si es válida. */
export function ubicacionValida(raw: unknown): { lat: number; lng: number } | null {
  if (!raw || typeof raw !== "object") return null;
  const { lat, lng } = raw as { lat?: unknown; lng?: unknown };
  if (typeof lat !== "number" || typeof lng !== "number") return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}
