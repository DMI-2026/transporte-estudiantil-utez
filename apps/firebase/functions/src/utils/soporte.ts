// Casos de soporte (#122).

export const TIPOS_CASO: Record<string, string> = {
  ayuda: "Ayuda",
  reporteUnidad: "Unidad en mal estado",
  reporteOperador: "Reporte de operador",
  unidadDescompuesta: "Unidad descompuesta",
};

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
