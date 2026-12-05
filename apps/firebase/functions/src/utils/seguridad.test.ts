import { esOperadorAprobado } from "./permisos";
import { documentosSinAprobar, estadoLicencia } from "./expediente";
import { evaluarLlegada } from "./llegada";
import { puedeCompartir, viajePublico } from "./compartir";
import { rolDePanico, ubicacionValida } from "./panico";

describe("permisos de operador (#126)", () => {
  it("solo un operador aprobado actúa como operador", () => {
    expect(esOperadorAprobado({ rol: "operador", estadoVerificacion: "aprobada" })).toBe(true);
    expect(esOperadorAprobado({ rol: "operador", estadoVerificacion: "pendiente" })).toBe(false);
    expect(esOperadorAprobado({ rol: "estudiante", estadoVerificacion: "aprobada" })).toBe(false);
    expect(esOperadorAprobado(undefined)).toBe(false);
  });
});

describe("expediente del operador (#114)", () => {
  it("faltan los obligatorios no aprobados", () => {
    expect(documentosSinAprobar([])).toEqual(["licencia", "ine", "selfie", "psicometrico"]);
    expect(
      documentosSinAprobar([
        { id: "licencia", estado: "aprobado" },
        { id: "ine", estado: "enRevision" },
        { id: "selfie", estado: "aprobado" },
        { id: "psicometrico", estado: "aprobado" },
      ]),
    ).toEqual(["ine"]);
  });

  it("clasifica la licencia", () => {
    const hoy = new Date("2026-12-03T12:00:00Z");
    expect(estadoLicencia(new Date("2026-12-01"), hoy)).toBe("vencida");
    expect(estadoLicencia(null, hoy)).toBe("vencida");
    expect(estadoLicencia(new Date("2026-12-20"), hoy)).toBe("porVencer");
    expect(estadoLicencia(new Date("2027-06-01"), hoy)).toBe("vigente");
  });
});

describe("llegada a la parada (#115)", () => {
  const parada = { latitude: 18.86, longitude: -99.21 };
  const ahora = new Date("2026-12-03T12:00:00Z");
  const reciente = new Date("2026-12-03T11:59:30Z");

  it("acepta a menos de 150 m con ubicación reciente", () => {
    expect(evaluarLlegada({ ubicacion: { latitude: 18.8605, longitude: -99.21 }, ubicacionEn: reciente, parada, ahora })).toEqual({ ok: true, manual: false });
  });

  it("rechaza lejos, sin ubicación o con ubicación vieja", () => {
    expect(evaluarLlegada({ ubicacion: { latitude: 18.864, longitude: -99.21 }, ubicacionEn: reciente, parada, ahora }).ok).toBe(false);
    expect(evaluarLlegada({ ubicacion: { latitude: 18.8605, longitude: -99.21 }, ubicacionEn: new Date("2026-12-03T11:50:00Z"), parada, ahora }).ok).toBe(false);
    expect(evaluarLlegada({ ubicacion: null, parada, ahora }).ok).toBe(false);
  });

  it("la llegada manual exige motivo", () => {
    expect(evaluarLlegada({ parada, ahora, motivoManual: "Sin señal GPS" })).toEqual({ ok: true, manual: true });
    expect(evaluarLlegada({ parada, ahora, motivoManual: "x" }).ok).toBe(false);
  });
});

describe("viaje compartido (#117)", () => {
  const salida = { operadorId: "op", estado: "enCurso" };

  it("comparten el operador y pasajeros con reserva, solo en curso", () => {
    expect(puedeCompartir({ uid: "op", salida })).toBe(true);
    expect(puedeCompartir({ uid: "e", salida, estadoReserva: "abordada" })).toBe(true);
    expect(puedeCompartir({ uid: "e", salida, estadoReserva: "cancelada" })).toBe(false);
    expect(puedeCompartir({ uid: "op", salida: { ...salida, estado: "finalizada" } })).toBe(false);
  });

  it("no publica teléfono ni correo", () => {
    const v = viajePublico({
      activo: true,
      salida: { estado: "enCurso", paradaActual: 0, unidad: "07" },
      ruta: { nombre: "Centro" },
      operador: { nombreCompleto: "Luis Pérez", email: "x@y.com", telefono: "777" },
      paradas: [{ nombre: "A" }, { nombre: "B" }],
    });
    expect(v.operador).toBe("Luis");
    expect(JSON.stringify(v)).not.toMatch(/777|x@y\.com/);
    expect(viajePublico({ activo: false, salida, ruta: undefined, operador: undefined, paradas: [] })).toEqual({ terminado: true });
  });
});

describe("botón de pánico (#118)", () => {
  it("lo activan el operador o un pasajero, en viaje en curso", () => {
    const s = { operadorId: "op", estado: "enCurso" };
    expect(rolDePanico({ uid: "op", salida: s })).toBe("operador");
    expect(rolDePanico({ uid: "e", salida: s, estadoReserva: "abordada" })).toBe("estudiante");
    expect(rolDePanico({ uid: "e", salida: s, estadoReserva: "cancelada" })).toBeNull();
    expect(ubicacionValida({ lat: 91, lng: 0 })).toBeNull();
    expect(ubicacionValida({ lat: 18.8, lng: -99.2 })).toEqual({ lat: 18.8, lng: -99.2 });
  });
});
