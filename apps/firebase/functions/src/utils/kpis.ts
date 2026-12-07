// KPIs de operación por día (#121).
import { resumirCobros } from "./cobro";
import { ESTADO_SALIDA } from "../constants";

/** Una salida es puntual si inició a más tardar 5 min después de lo programado. */
export const TOLERANCIA_PUNTUALIDAD_MS = 5 * 60 * 1000;

type Fecha = Date | null | undefined;

export interface SalidaKpi {
  estado?: unknown;
  rutaId?: unknown;
  fechaHoraSalida?: Fecha;
  iniciadaEn?: Fecha;
  asientosTotales?: unknown;
}

export interface KpisDia {
  salidas: { total: number; finalizadas: number; canceladas: number; enCurso: number; programadas: number };
  puntualidad: number | null;
  ocupacion: number | null;
  noShow: number | null;
  abordados: number;
  ingresos: { pagos: number; cobrado: number; paraOperadores: number; comision: number };
  incidentes: Record<string, number>;
}

const proporcion = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 1000 : null);

export function calcularKpisDia(p: {
  salidas: SalidaKpi[];
  reservas: { estado?: unknown }[];
  pagos: { monto?: unknown; pagoOperador?: unknown; requiereReembolso?: unknown; estado?: unknown }[];
  alertas: { tipo?: unknown }[];
  reportes: { tipo?: unknown }[];
}): KpisDia {
  const cuenta = (e: string) => p.salidas.filter((s) => s.estado === e).length;
  const iniciadas = p.salidas.filter((s) => s.iniciadaEn && s.fechaHoraSalida);
  const puntuales = iniciadas.filter(
    (s) => s.iniciadaEn!.getTime() - s.fechaHoraSalida!.getTime() <= TOLERANCIA_PUNTUALIDAD_MS,
  ).length;
  const asientos = p.salidas
    .filter((s) => s.estado === ESTADO_SALIDA.finalizada || s.estado === ESTADO_SALIDA.enCurso)
    .reduce((t, s) => t + (typeof s.asientosTotales === "number" ? s.asientosTotales : 0), 0);
  const abordados = p.reservas.filter((r) => r.estado === "abordada").length;
  const noShow = p.reservas.filter((r) => r.estado === "noShow").length;
  const pagadas = p.reservas.filter((r) => ["reservada", "abordada", "noShow"].includes(String(r.estado))).length;

  const incidentes: Record<string, number> = {};
  for (const x of [...p.alertas, ...p.reportes]) {
    const tipo = String(x.tipo ?? "otro");
    incidentes[tipo] = (incidentes[tipo] ?? 0) + 1;
  }
  return {
    salidas: {
      total: p.salidas.length,
      finalizadas: cuenta(ESTADO_SALIDA.finalizada),
      canceladas: cuenta(ESTADO_SALIDA.cancelada),
      enCurso: cuenta(ESTADO_SALIDA.enCurso),
      programadas: cuenta(ESTADO_SALIDA.programada),
    },
    puntualidad: proporcion(puntuales, iniciadas.length),
    ocupacion: proporcion(abordados, asientos),
    noShow: proporcion(noShow, pagadas),
    abordados,
    ingresos: resumirCobros(p.pagos),
    incidentes,
  };
}

/** "2026-12-03" en hora de México (UTC-6, sin horario de verano). */
export function claveDia(fecha: Date): string {
  return new Date(fecha.getTime() - 6 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** Inicio y fin (UTC) del día local `clave`. */
export function rangoDia(clave: string): { desde: Date; hasta: Date } {
  const desde = new Date(`${clave}T06:00:00.000Z`);
  return { desde, hasta: new Date(desde.getTime() + 24 * 60 * 60 * 1000) };
}
