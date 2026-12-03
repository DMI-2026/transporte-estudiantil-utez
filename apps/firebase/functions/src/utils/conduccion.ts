// Velocidad y posible accidente con las lecturas del GPS (#120).

export const LIMITE_VELOCIDAD_KMH = 80;
export const TIEMPO_EXCESO_MS = 30 * 1000;
/** Velocidad previa a partir de la cual una parada súbita es sospechosa. */
export const VELOCIDAD_RAPIDA_KMH = 40;
export const VELOCIDAD_DETENIDO_KMH = 5;
/** Tiempo para responder "¿Todo bien?" antes de alertar al admin. */
export const TIEMPO_RESPUESTA_MS = 60 * 1000;

export interface EstadoConduccion {
  excesoDesde: number | null;
  excesoAvisado: boolean;
  ultimaVelocidad: number | null;
  verificacionDesde: number | null;
}

export interface ResultadoConduccion {
  estado: EstadoConduccion;
  /** Registrar un exceso de velocidad (una vez por tramo). */
  exceso: boolean;
  /** Preguntar al operador "¿Todo bien?". */
  pedirVerificacion: boolean;
  /** Sin respuesta a tiempo: alertar al admin. */
  posibleAccidente: boolean;
}

export function evaluarConduccion(p: {
  velocidad: number | null;
  ahora: number;
  enParada: boolean;
  limite: number;
  previo: EstadoConduccion;
}): ResultadoConduccion {
  const v = p.velocidad;
  const previo = p.previo;

  // Exceso sostenido.
  const rapido = v !== null && v > p.limite;
  const excesoDesde = rapido ? previo.excesoDesde ?? p.ahora : null;
  const sostenido = excesoDesde !== null && p.ahora - excesoDesde >= TIEMPO_EXCESO_MS;
  const exceso = sostenido && !previo.excesoAvisado;
  const excesoAvisado = rapido ? previo.excesoAvisado || exceso : false;

  // Venía rápido y quedó detenido fuera de parada.
  let verificacionDesde = previo.verificacionDesde;
  let pedirVerificacion = false;
  let posibleAccidente = false;
  if (verificacionDesde === null) {
    const frenoSubito =
      previo.ultimaVelocidad !== null &&
      previo.ultimaVelocidad >= VELOCIDAD_RAPIDA_KMH &&
      v !== null &&
      v <= VELOCIDAD_DETENIDO_KMH &&
      !p.enParada;
    if (frenoSubito) {
      verificacionDesde = p.ahora;
      pedirVerificacion = true;
    }
  } else if (p.ahora - verificacionDesde >= TIEMPO_RESPUESTA_MS) {
    posibleAccidente = true;
    verificacionDesde = null;
  }

  return {
    estado: { excesoDesde, excesoAvisado, ultimaVelocidad: v ?? previo.ultimaVelocidad, verificacionDesde },
    exceso,
    pedirVerificacion,
    posibleAccidente,
  };
}
