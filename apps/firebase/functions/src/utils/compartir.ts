import { ESTADO_SALIDA } from "../constants";
// Viaje compartido por enlace (#117): qué se publica y quién puede compartir.

export const ESTADOS_RESERVA_QUE_COMPARTEN = ["reservada", "abordada"];

export function puedeCompartir(p: {
  uid: string;
  salida: { operadorId?: unknown; estado?: unknown };
  estadoReserva?: unknown;
}): boolean {
  if (p.salida.estado !== ESTADO_SALIDA.enCurso) return false;
  if (p.salida.operadorId === p.uid) return true;
  return ESTADOS_RESERVA_QUE_COMPARTEN.includes(String(p.estadoReserva));
}

export interface ViajePublico {
  terminado: boolean;
  ruta?: string;
  unidad?: string;
  operador?: string;
  ubicacion?: { lat: number; lng: number } | null;
  paradaActual?: string | null;
  siguienteParada?: string | null;
  paradas?: { nombre: string; lat: number | null; lng: number | null }[];
}

/**
 * Solo datos del viaje: ruta, unidad, nombre de pila del operador, ubicación y
 * paradas. Nunca datos de otros pasajeros.
 */
export function viajePublico(p: {
  activo: boolean;
  salida: Record<string, unknown> | undefined;
  ruta: Record<string, unknown> | undefined;
  operador: Record<string, unknown> | undefined;
  paradas: Record<string, unknown>[];
}): ViajePublico {
  if (!p.activo || !p.salida || p.salida.estado !== ESTADO_SALIDA.enCurso) return { terminado: true };
  const nombres = p.paradas.map((d) => String(d.nombre ?? "Parada"));
  const indice = typeof p.salida.paradaActual === "number" ? p.salida.paradaActual : 0;
  const u = p.salida.ubicacionActual as { latitude: number; longitude: number } | undefined;
  return {
    terminado: false,
    ruta: String(p.ruta?.nombre ?? "Ruta"),
    unidad: String(p.salida.unidad ?? "Unidad"),
    operador: String(p.operador?.nombreCompleto ?? "Operador").trim().split(/\s+/)[0],
    ubicacion: u ? { lat: u.latitude, lng: u.longitude } : null,
    paradaActual: nombres[indice] ?? null,
    siguienteParada: nombres[indice + 1] ?? null,
    paradas: p.paradas.map((d) => ({
      nombre: String(d.nombre ?? "Parada"),
      lat: (d.ubicacion as { latitude?: number } | undefined)?.latitude ?? null,
      lng: (d.ubicacion as { longitude?: number } | undefined)?.longitude ?? null,
    })),
  };
}
