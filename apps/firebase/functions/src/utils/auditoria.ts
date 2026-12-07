import { ESTADO_SALIDA } from "../constants";
// Bitácora de auditoría (#24): qué cambios administrativos se registran.

/** Campos que importan por colección; los demás cambios no se registran. */
export const CAMPOS_AUDITADOS: Record<string, string[]> = {
  usuarios: ["rol", "estadoVerificacion", "suspendido"],
  rutas: ["nombre", "descripcion", "activa", "polyline", "toleranciaMinutos"],
  paradas: ["nombre", "orden", "ubicacion", "activa", "rutaId"],
  salidas: ["estado", "operadorId", "unidadId", "fechaHoraSalida", "asientosTotales", "rutaId"],
  config: ["base", "costoKm", "porcentajeOperador"],
  unidades: ["placas", "numeroEconomico", "capacidad", "estado"],
};

type Datos = Record<string, unknown> | undefined;

export interface EventoAuditoria {
  accion: string;
  datosPrevios: Record<string, unknown> | null;
  datosNuevos: Record<string, unknown> | null;
}

function iguales(a: unknown, b: unknown): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

function elegir(datos: Datos, campos: string[]): Record<string, unknown> {
  const r: Record<string, unknown> = {};
  for (const c of campos) if (datos && c in datos) r[c] = datos[c];
  return r;
}

/**
 * Decide si un cambio en [coleccion] se registra y qué acción es. Solo cuenta
 * los campos auditados; un cambio de ubicación o de cupo por reservas no.
 */
export function eventoDeAuditoria(coleccion: string, antes: Datos, despues: Datos): EventoAuditoria | null {
  const campos = CAMPOS_AUDITADOS[coleccion];
  if (!campos) return null;
  if (!antes && !despues) return null;
  if (!antes) return { accion: `crear_${coleccion}`, datosPrevios: null, datosNuevos: elegir(despues, campos) };
  if (!despues) return { accion: `eliminar_${coleccion}`, datosPrevios: elegir(antes, campos), datosNuevos: null };

  const cambiados = campos.filter((c) => !iguales(antes[c], despues[c]));
  if (cambiados.length === 0) return null;

  let accion = `editar_${coleccion}`;
  if (coleccion === "usuarios") {
    accion = cambiados.includes("rol") ? "cambiar_rol" : cambiados.includes("suspendido") ? "cambiar_acceso" : "cambiar_verificacion";
  } else if (coleccion === "salidas" && cambiados.includes("estado") && despues.estado === ESTADO_SALIDA.cancelada) {
    accion = "cancelar_salida";
  } else if (coleccion === "salidas" && cambiados.length === 1 && cambiados[0] === "estado") {
    // Iniciar o finalizar un recorrido es operación normal del operador, no administrativa.
    return null;
  } else if (coleccion === "config") {
    accion = "editar_tarifas";
  }
  return { accion, datosPrevios: elegir(antes, cambiados), datosNuevos: elegir(despues, cambiados) };
}

/** Texto para buscar en el panel: acción, colección, documento y usuario. */
export function textoBusqueda(p: { accion: string; entidad: string; entidadId: string; usuarioId: string | null }): string {
  return `${p.accion} ${p.entidad} ${p.entidadId} ${p.usuarioId ?? "sistema"}`.toLowerCase();
}
