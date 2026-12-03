// Reglas del expediente del operador (#113, #114).

export const DOCUMENTOS_OBLIGATORIOS = ["licencia", "ine", "selfie", "psicometrico"];

/** Días antes del vencimiento de la licencia en que se avisa. */
export const DIAS_AVISO_LICENCIA = 30;

/** Obligatorios que aún no están aprobados. */
export function documentosSinAprobar(
  docs: { id: string; estado?: unknown }[],
): string[] {
  const aprobados = new Set(docs.filter((d) => d.estado === "aprobado").map((d) => d.id));
  return DOCUMENTOS_OBLIGATORIOS.filter((id) => !aprobados.has(id));
}

export type EstadoLicencia = "vigente" | "porVencer" | "vencida";

export function estadoLicencia(vence: Date | null | undefined, ahora: Date): EstadoLicencia {
  if (!vence) return "vencida";
  if (vence.getTime() <= ahora.getTime()) return "vencida";
  const limite = ahora.getTime() + DIAS_AVISO_LICENCIA * 24 * 60 * 60 * 1000;
  return vence.getTime() <= limite ? "porVencer" : "vigente";
}
