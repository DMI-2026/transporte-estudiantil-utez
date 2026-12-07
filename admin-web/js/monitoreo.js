// Lógica del mapa de monitoreo (#121), sin dependencias del navegador.

export const SIN_SENAL_MS = 2 * 60 * 1000;

export const ESTADOS_MAPA = {
  enCurso: { texto: "En curso", color: "#1E8E3E" },
  programada: { texto: "Aún no sale", color: "#2F6FEB" },
  problema: { texto: "Con problema", color: "#B3261E" },
  sinSenal: { texto: "Sin señal", color: "#7A8793" },
  finalizada: { texto: "Finalizada o cancelada", color: "#B8C0C8" },
};

/**
 * Estado de una salida en el mapa. `s` trae estado, alertaActiva,
 * avisoRetraso y ubicacionEn (Date o null).
 */
export function estadoEnMapa(s, ahora) {
  if (s.estado === "finalizada" || s.estado === "cancelada") return "finalizada";
  if (s.estado === "programada") return "programada";
  if (s.alertaActiva || s.avisoRetraso) return "problema";
  if (!s.ubicacionEn || ahora - s.ubicacionEn.getTime() > SIN_SENAL_MS) return "sinSenal";
  return "enCurso";
}

/** Suma los KPIs diarios de varios días; las proporciones se promedian. */
export function sumarKpis(dias) {
  const total = { dias: dias.length, salidas: 0, finalizadas: 0, canceladas: 0, abordados: 0, cobrado: 0, paraOperadores: 0, comision: 0, incidentes: {} };
  const promedios = { puntualidad: [], ocupacion: [], noShow: [] };
  for (const d of dias) {
    total.salidas += d.salidas?.total ?? 0;
    total.finalizadas += d.salidas?.finalizadas ?? 0;
    total.canceladas += d.salidas?.canceladas ?? 0;
    total.abordados += d.abordados ?? 0;
    total.cobrado += d.ingresos?.cobrado ?? 0;
    total.paraOperadores += d.ingresos?.paraOperadores ?? 0;
    total.comision += d.ingresos?.comision ?? 0;
    for (const [tipo, n] of Object.entries(d.incidentes ?? {})) total.incidentes[tipo] = (total.incidentes[tipo] ?? 0) + n;
    for (const k of Object.keys(promedios)) if (typeof d[k] === "number") promedios[k].push(d[k]);
  }
  for (const [k, v] of Object.entries(promedios)) total[k] = v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  return total;
}

/** Decodifica una polyline codificada (precisión 1e5, como la que guarda la ruta). */
export function decodificarPolyline(texto) {
  const puntos = [];
  let i = 0, lat = 0, lng = 0;
  while (i < texto.length) {
    for (const eje of ["lat", "lng"]) {
      let resultado = 0, desplazamiento = 0, byte;
      do {
        byte = texto.charCodeAt(i++) - 63;
        resultado |= (byte & 0x1f) << desplazamiento;
        desplazamiento += 5;
      } while (byte >= 0x20 && i < texto.length);
      const delta = resultado & 1 ? ~(resultado >> 1) : resultado >> 1;
      if (eje === "lat") lat += delta; else lng += delta;
    }
    puntos.push([lat / 1e5, lng / 1e5]);
  }
  return puntos;
}

/** Trazo de una ruta: su polyline si la tiene; si no, las paradas unidas en orden. */
export function trazoDeRuta(ruta) {
  const dePolyline = ruta.polyline ? decodificarPolyline(ruta.polyline) : [];
  if (dePolyline.length > 1) return dePolyline;
  return ruta.paradas.filter((p) => p.lat !== "" && p.lng !== "").map((p) => [Number(p.lat), Number(p.lng)]);
}
