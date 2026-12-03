// Detección de desvío de ruta y detenciones largas (#116).

export type Punto = { lat: number; lng: number };

/** Con trazo de la ruta. */
export const UMBRAL_DESVIO_METROS = 300;
/** Sin trazo se mide contra la línea entre paradas, que es menos exacta. */
export const UMBRAL_DESVIO_SIN_TRAZO_METROS = 600;
export const TIEMPO_DESVIO_MS = 2 * 60 * 1000;
export const TIEMPO_DETENIDO_MS = 10 * 60 * 1000;
/** Moverse menos que esto entre lecturas cuenta como detenido. */
export const MOVIMIENTO_MINIMO_METROS = 25;
/** Detenerse a menos de esto de una parada es normal. */
export const RADIO_PARADA_METROS = 100;

/** Decodifica un encoded polyline de Google (precisión 5). */
export function decodificarPolyline(codificada: string): Punto[] {
  const puntos: Punto[] = [];
  let i = 0;
  let lat = 0;
  let lng = 0;
  const siguiente = () => {
    let resultado = 0;
    let corrimiento = 0;
    let b: number;
    do {
      b = codificada.charCodeAt(i++) - 63;
      resultado |= (b & 0x1f) << corrimiento;
      corrimiento += 5;
    } while (b >= 0x20 && i < codificada.length + 1);
    return resultado & 1 ? ~(resultado >> 1) : resultado >> 1;
  };
  while (i < codificada.length) {
    lat += siguiente();
    lng += siguiente();
    puntos.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return puntos;
}

/** Proyección local en metros alrededor de `origen` (sirve para pocos km). */
function aMetros(p: Punto, origen: Punto): { x: number; y: number } {
  const k = 111320;
  return { x: (p.lng - origen.lng) * k * Math.cos((origen.lat * Math.PI) / 180), y: (p.lat - origen.lat) * k };
}

export function distanciaMetros(a: Punto, b: Punto): number {
  const v = aMetros(b, a);
  return Math.hypot(v.x, v.y);
}

/** Distancia mínima del punto a la línea formada por `linea`. */
export function distanciaALinea(punto: Punto, linea: Punto[]): number {
  if (linea.length === 0) return Infinity;
  if (linea.length === 1) return distanciaMetros(punto, linea[0]);
  let minima = Infinity;
  for (let i = 0; i < linea.length - 1; i++) {
    const a = aMetros(linea[i], punto);
    const b = aMetros(linea[i + 1], punto);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const largo = dx * dx + dy * dy;
    const t = largo === 0 ? 0 : Math.max(0, Math.min(1, -(a.x * dx + a.y * dy) / largo));
    minima = Math.min(minima, Math.hypot(a.x + t * dx, a.y + t * dy));
  }
  return minima;
}

export interface EstadoVigilancia {
  fueraDesde: number | null;
  detenidoDesde: number | null;
  ultimaPosicion: Punto | null;
  /** Cuándo se registró [ultimaPosicion]: desde ahí cuenta la detención. */
  ultimaPosicionEn: number | null;
}

export interface ResultadoVigilancia {
  estado: EstadoVigilancia;
  alerta: "desvio" | "detenido" | null;
}

/**
 * Con cada ubicación nueva decide si hay desvío (fuera del trazo por más de
 * 2 min) o detención larga (más de 10 min quieto lejos de toda parada).
 */
export function vigilar(p: {
  posicion: Punto;
  ahora: number;
  linea: Punto[];
  conTrazo: boolean;
  paradas: Punto[];
  previo: EstadoVigilancia;
}): ResultadoVigilancia {
  const umbral = p.conTrazo ? UMBRAL_DESVIO_METROS : UMBRAL_DESVIO_SIN_TRAZO_METROS;
  const fuera = p.linea.length > 0 && distanciaALinea(p.posicion, p.linea) > umbral;
  const fueraDesde = fuera ? p.previo.fueraDesde ?? p.ahora : null;

  const quieto =
    p.previo.ultimaPosicion !== null &&
    distanciaMetros(p.previo.ultimaPosicion, p.posicion) < MOVIMIENTO_MINIMO_METROS;
  const enParada = p.paradas.some((s) => distanciaMetros(s, p.posicion) <= RADIO_PARADA_METROS);
  const detenidoDesde =
    quieto && !enParada ? p.previo.detenidoDesde ?? p.previo.ultimaPosicionEn ?? p.ahora : null;

  let alerta: ResultadoVigilancia["alerta"] = null;
  if (fueraDesde !== null && p.ahora - fueraDesde >= TIEMPO_DESVIO_MS) alerta = "desvio";
  else if (detenidoDesde !== null && p.ahora - detenidoDesde >= TIEMPO_DETENIDO_MS) alerta = "detenido";

  // La posición de referencia para "quieto" solo cambia si se movió.
  const ultimaPosicion = quieto ? p.previo.ultimaPosicion : p.posicion;
  const ultimaPosicionEn = quieto ? p.previo.ultimaPosicionEn : p.ahora;
  return { estado: { fueraDesde, detenidoDesde, ultimaPosicion, ultimaPosicionEn }, alerta };
}
