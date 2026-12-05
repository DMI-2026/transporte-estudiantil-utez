import {
  decidirPagoAprobado,
  esErrorTransitorio,
  limiteParaPagar,
  montoDeSalida,
  pagoOperador,
  precioDeParada,
  puedeCrearPreferencia,
  reembolsoLiberaAsiento,
  reglaDesde,
  resumirCobros,
  webhookPuedeCambiar,
} from "./cobro";

const regla = { base: 10, costoKm: 1.5, porcentajeOperador: 0.7 };
const paradas = [
  { id: "centro", ubicacion: { latitude: 18.922, longitude: -99.2342 } },
  { id: "sin-ubicacion" },
  { id: "utez", ubicacion: { latitude: 18.8466, longitude: -99.2006 } },
];

describe("monto del pago (#128: lo decide el servidor)", () => {
  it("usa el precio de la salida o $20", () => {
    expect(montoDeSalida(undefined)).toBe(20);
    expect(montoDeSalida({ precio: 35.5 })).toBe(35.5);
    expect(montoDeSalida({ precio: -1 })).toBe(20);
    expect(montoDeSalida({ precio: "99" })).toBe(20);
  });

  it("con la fórmula cobra por distancia a la última parada", () => {
    expect(precioDeParada(regla, paradas, "centro")).toBe(24);
    expect(precioDeParada(regla, paradas, "utez")).toBe(10);
    expect(precioDeParada(regla, paradas, "sin-ubicacion")).toBeNull();
    expect(pagoOperador(regla, 25)).toBe(17.5);
  });

  it("ignora fórmulas inválidas", () => {
    expect(reglaDesde({ base: 10 })).toBeNull();
    expect(reglaDesde({ base: 10, costoKm: 1, porcentajeOperador: 2 })).toBeNull();
    expect(reglaDesde(regla)).toEqual(regla);
  });
});

describe("aprobación del pago (#127, #130)", () => {
  it("solo confirma una reserva pendiente pagada completa", () => {
    expect(decidirPagoAprobado("pendientePago", 20, 20)).toBe("confirmar");
    expect(decidirPagoAprobado("pendientePago", 20, 1)).toBe("montoIncorrecto");
    expect(decidirPagoAprobado("cancelada", 20, 20)).toBe("reservaNoVigente");
    expect(decidirPagoAprobado("reservada", 20, 20)).toBe("yaConfirmada");
  });

  it("una reserva sin pagar vence a los 10 minutos", () => {
    expect(limiteParaPagar(new Date("2026-12-03T10:10:00Z")).toISOString()).toBe("2026-12-03T10:00:00.000Z");
  });
});

describe("pagos procesados (#132) y reembolsos (#137)", () => {
  it("no rehace un pago que ya no está pendiente", () => {
    expect(puedeCrearPreferencia(undefined)).toBe(true);
    expect(puedeCrearPreferencia("pendiente")).toBe(true);
    expect(puedeCrearPreferencia("aprobado")).toBe(false);
    expect(puedeCrearPreferencia("reembolsado")).toBe(false);
  });

  it("el webhook nunca re-aprueba un pago reembolsado", () => {
    expect(webhookPuedeCambiar("pendiente")).toBe(true);
    for (const e of ["aprobado", "reembolsado", "reembolsando", "rechazado"]) {
      expect(webhookPuedeCambiar(e)).toBe(false);
    }
  });

  it("solo una reserva confirmada regresa su asiento al reembolsar", () => {
    expect(reembolsoLiberaAsiento("reservada")).toBe(true);
    expect(reembolsoLiberaAsiento("cancelada")).toBe(false);
    expect(reembolsoLiberaAsiento("abordada")).toBe(false);
  });
});

describe("errores del webhook (#138)", () => {
  it("reintenta solo lo transitorio", () => {
    expect(esErrorTransitorio({ status: 503 })).toBe(true);
    expect(esErrorTransitorio({ status: 429 })).toBe(true);
    expect(esErrorTransitorio({ status: 404 })).toBe(false);
    expect(esErrorTransitorio(new Error("request timeout"))).toBe(true);
    expect(esErrorTransitorio({ code: "ECONNRESET" })).toBe(true);
    expect(esErrorTransitorio(new Error("Pago o reserva no encontrado"))).toBe(false);
  });
});

describe("ingresos", () => {
  it("suma solo pagos aprobados que confirmaron reserva", () => {
    expect(
      resumirCobros([
        { estado: "aprobado", monto: 25, pagoOperador: 17.5 },
        { estado: "aprobado", monto: 20, pagoOperador: 14, requiereReembolso: true },
        { estado: "pendiente", monto: 20 },
        { estado: "aprobado", monto: 24, pagoOperador: 16.8 },
      ]),
    ).toEqual({ pagos: 2, cobrado: 49, paraOperadores: 34.3, comision: 14.7 });
  });
});
