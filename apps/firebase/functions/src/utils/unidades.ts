// Unidades y su documentación (#124).

export const DOCUMENTOS_UNIDAD = ["tarjetaCirculacion", "refrendo", "seguro", "verificacion", "permiso"];
export const DIAS_AVISO_VENCIMIENTO = 30;

export interface EvaluacionUnidad {
  asignable: boolean;
  vencidos: string[];
  porVencer: string[];
  faltantes: string[];
}

/** Activa y sin documentos vencidos = se puede asignar a una salida. */
export function evaluarUnidad(p: {
  estado: unknown;
  documentos: { tipo: string; vence?: Date | null }[];
  ahora: Date;
}): EvaluacionUnidad {
  const limite = p.ahora.getTime() + DIAS_AVISO_VENCIMIENTO * 24 * 60 * 60 * 1000;
  const vencidos: string[] = [];
  const porVencer: string[] = [];
  for (const d of p.documentos) {
    if (!d.vence) continue;
    if (d.vence.getTime() <= p.ahora.getTime()) vencidos.push(d.tipo);
    else if (d.vence.getTime() <= limite) porVencer.push(d.tipo);
  }
  const tiene = new Set(p.documentos.map((d) => d.tipo));
  return {
    asignable: p.estado === "activa" && vencidos.length === 0,
    vencidos: vencidos.sort(),
    porVencer: porVencer.sort(),
    faltantes: DOCUMENTOS_UNIDAD.filter((t) => !tiene.has(t)),
  };
}

export function mismaEvaluacion(a: unknown, b: EvaluacionUnidad): boolean {
  if (!a || typeof a !== "object") return false;
  const x = a as Record<string, unknown>;
  const igual = (l: unknown, r: string[]) => Array.isArray(l) && l.join() === r.join();
  return (
    x.asignable === b.asignable &&
    igual(x.vencidos, b.vencidos) &&
    igual(x.porVencer, b.porVencer) &&
    igual(x.faltantes, b.faltantes)
  );
}
