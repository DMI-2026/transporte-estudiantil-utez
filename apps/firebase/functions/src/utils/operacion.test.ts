import { decodificarPolyline, distanciaALinea, EstadoVigilancia, vigilar } from "./desvio";
import { EstadoConduccion, evaluarConduccion } from "./conduccion";
import { reservasNoPresentadas, toleranciaDeRuta } from "./tolerancia";
import { calcularKpisDia, claveDia } from "./kpis";
import { evaluarUnidad, mismaEvaluacion, DOCUMENTOS_UNIDAD } from "./unidades";
import { avisoDeRetraso } from "./reportesViaje";
import { destinatariosDeMensaje } from "./soporte";

describe("desvío y detención (#116)", () => {
  const linea = [{ lat: 18.85, lng: -99.2 }, { lat: 18.86, lng: -99.2 }];
  const vacio: EstadoVigilancia = { fueraDesde: null, detenidoDesde: null, ultimaPosicion: null, ultimaPosicionEn: null };

  it("decodifica el trazo y mide la distancia", () => {
    expect(decodificarPolyline("_p~iF~ps|U_ulLnnqC_mqNvxq`@")).toHaveLength(3);
    expect(distanciaALinea({ lat: 18.855, lng: -99.2 }, linea)).toBeLessThan(1);
  });

  it("alerta tras 2 minutos fuera de la ruta", () => {
    let r = vigilar({ posicion: { lat: 18.855, lng: -99.195 }, ahora: 0, linea, conTrazo: true, paradas: [], previo: vacio });
    expect(r.alerta).toBeNull();
    r = vigilar({ posicion: { lat: 18.856, lng: -99.195 }, ahora: 121000, linea, conTrazo: true, paradas: [], previo: r.estado });
    expect(r.alerta).toBe("desvio");
  });

  it("alerta tras 10 minutos detenido lejos de paradas", () => {
    const quieto = { lat: 18.855, lng: -99.2001 };
    let e = vacio;
    let r = vigilar({ posicion: quieto, ahora: 0, linea, conTrazo: true, paradas: [], previo: e });
    e = r.estado;
    r = vigilar({ posicion: quieto, ahora: 600000, linea, conTrazo: true, paradas: [], previo: e });
    expect(r.alerta).toBe("detenido");
  });
});

describe("velocidad (#120)", () => {
  const vacio: EstadoConduccion = { excesoDesde: null, excesoAvisado: false, ultimaVelocidad: null, verificacionDesde: null };
  const paso = (prev: EstadoConduccion, v: number, t: number, enParada = false) =>
    evaluarConduccion({ velocidad: v, ahora: t, enParada, limite: 80, previo: prev });

  it("registra un exceso sostenido una vez por tramo", () => {
    let r = paso(vacio, 95, 0);
    r = paso(r.estado, 96, 30000);
    expect(r.exceso).toBe(true);
    r = paso(r.estado, 97, 40000);
    expect(r.exceso).toBe(false);
  });

  it("pregunta si todo está bien y, sin respuesta, alerta", () => {
    let r = paso(vacio, 55, 0);
    r = paso(r.estado, 2, 10000);
    expect(r.pedirVerificacion).toBe(true);
    r = paso(r.estado, 0, 70000);
    expect(r.posibleAccidente).toBe(true);
  });
});

describe("tolerancia y no presentados (#111)", () => {
  it("marca solo reservas sin abordar de paradas pasadas", () => {
    const reservas = [
      { id: "a", paradaId: "p1", estado: "reservada" },
      { id: "b", paradaId: "p1", estado: "abordada" },
      { id: "c", paradaId: "p2", estado: "reservada" },
    ];
    expect(reservasNoPresentadas(["p1", "p2", "p3"], 1, reservas)).toEqual(["a"]);
    expect(reservasNoPresentadas(["p1", "p2", "p3"], 3, reservas)).toEqual(["a", "c"]);
    expect(toleranciaDeRuta({ toleranciaMinutos: 5 })).toBe(5);
    expect(toleranciaDeRuta(undefined)).toBe(3);
  });
});

describe("KPIs (#121)", () => {
  it("calcula puntualidad, ocupación y no presentados", () => {
    const prog = new Date("2026-12-03T13:00:00Z");
    const k = calcularKpisDia({
      salidas: [
        { estado: "finalizada", fechaHoraSalida: prog, iniciadaEn: new Date("2026-12-03T13:03:00Z"), asientosTotales: 20 },
        { estado: "finalizada", fechaHoraSalida: prog, iniciadaEn: new Date("2026-12-03T13:12:00Z"), asientosTotales: 20 },
      ],
      reservas: [{ estado: "abordada" }, { estado: "abordada" }, { estado: "noShow" }, { estado: "reservada" }],
      pagos: [],
      alertas: [{ tipo: "desvio" }],
      reportes: [],
    });
    expect(k.puntualidad).toBe(0.5);
    expect(k.ocupacion).toBe(0.05);
    expect(k.noShow).toBe(0.25);
    expect(claveDia(new Date("2026-12-03T05:30:00Z"))).toBe("2026-12-02");
  });
});

describe("unidades (#124)", () => {
  it("una unidad con documentos vencidos no es asignable", () => {
    const hoy = new Date("2026-12-03T12:00:00Z");
    const r = evaluarUnidad({ estado: "activa", documentos: [{ tipo: "seguro", vence: new Date("2026-11-01") }], ahora: hoy });
    expect(r.asignable).toBe(false);
    expect(r.vencidos).toEqual(["seguro"]);
    const t = evaluarUnidad({ estado: "enTaller", documentos: [], ahora: hoy });
    expect(t.asignable).toBe(false);
    expect(mismaEvaluacion({ faltantes: DOCUMENTOS_UNIDAD, porVencer: [], vencidos: [], asignable: false }, t)).toBe(true);
  });
});

describe("avisos (#119, #122)", () => {
  it("tráfico o calle cerrada avisan retraso", () => {
    expect(avisoDeRetraso({ tipo: "trafico", salidaId: "s1" })).toBe("Retraso por tráfico");
    expect(avisoDeRetraso({ tipo: "accidente", salidaId: "s1" })).toBeNull();
  });

  it("un mensaje de soporte avisa a la otra parte", () => {
    expect(destinatariosDeMensaje({ autor: "e", creadoPor: "e", personal: ["adm", "sop"] })).toEqual(["adm", "sop"]);
    expect(destinatariosDeMensaje({ autor: "sop", creadoPor: "e", personal: ["adm", "sop"] })).toEqual(["e"]);
  });
});
