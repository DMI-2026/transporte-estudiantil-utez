// Salidas de regreso automáticas: al terminar una salida se programa la de la
// ruta inversa (ida ↔ regreso) con la misma unidad y el mismo operador.

export const DESCANSO_MINUTOS = 15;
/** Horario de operación (hora local de México): de 6:00 a 21:00 inclusive. */
export const HORARIO = { desdeMin: 6 * 60, hastaMin: 21 * 60, zona: "America/Mexico_City" } as const;
/** Una salida del mismo operador o unidad a menos de esto choca con el regreso. */
export const VENTANA_CONFLICTO_MIN = 60;

export function horaDeRegreso(finalizadaMs: number, descansoMin = DESCANSO_MINUTOS): number {
  return finalizadaMs + descansoMin * 60_000;
}

/** Minutos desde las 00:00 en la zona del horario de operación. */
export function minutosDelDia(ms: number, zona: string = HORARIO.zona): number {
  const partes = new Intl.DateTimeFormat("en-GB", { timeZone: zona, hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(new Date(ms));
  const h = Number(partes.find((p) => p.type === "hour")?.value);
  const m = Number(partes.find((p) => p.type === "minute")?.value);
  return h * 60 + m;
}

export function dentroDeHorario(ms: number): boolean {
  const min = minutosDelDia(ms);
  return min >= HORARIO.desdeMin && min <= HORARIO.hastaMin;
}

export type SalidaAgenda = { id: string; operadorId?: unknown; unidadId?: unknown; estado?: unknown; fechaMs: number };

/** ¿Hay otra salida viva del mismo operador (o unidad) cerca de `ms`? */
export function hayConflicto(
  agenda: SalidaAgenda[],
  campo: "operadorId" | "unidadId",
  valor: string,
  ms: number,
  ignorarId: string,
  ventanaMin = VENTANA_CONFLICTO_MIN,
): boolean {
  return agenda.some(
    (s) =>
      s.id !== ignorarId &&
      s[campo] === valor &&
      (s.estado === "programada" || s.estado === "enCurso") &&
      Math.abs(s.fechaMs - ms) < ventanaMin * 60_000,
  );
}

export type MotivoOmitido =
  | "sinRutaInversa"
  | "fueraDeHorario"
  | "operadorNoDisponible"
  | "unidadNoDisponible"
  | "sinUnidadNiOperador";

export const TEXTO_OMITIDO: Record<MotivoOmitido, string> = {
  sinRutaInversa: "La ruta no tiene ruta inversa configurada.",
  fueraDeHorario: "Quedaría fuera del horario de operación (6:00 a 21:00).",
  operadorNoDisponible: "El operador no está disponible (suspendido, sin aprobar o con otra salida cerca).",
  unidadNoDisponible: "La unidad no está disponible (inactiva, sin documentos vigentes o con otra salida cerca).",
  sinUnidadNiOperador: "La salida terminada no tiene operador o unidad asignados.",
};
