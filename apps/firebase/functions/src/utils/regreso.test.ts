import { dentroDeHorario, hayConflicto, horaDeRegreso, minutosDelDia } from "./regreso";

// 12:00 UTC = 06:00 en México (UTC-6 sin horario de verano).
const utc = (h: number, m = 0) => Date.UTC(2026, 11, 7, h, m);

describe("regreso automático", () => {
  it("el regreso sale 15 minutos después de terminar", () => {
    expect(horaDeRegreso(utc(15, 0)) - utc(15, 0)).toBe(15 * 60_000);
  });

  it("mide la hora en horario de México", () => {
    expect(minutosDelDia(utc(12, 0))).toBe(6 * 60);
    expect(minutosDelDia(utc(3, 30))).toBe(21 * 60 + 30);
  });

  it("solo opera de 6:00 a 21:00", () => {
    expect(dentroDeHorario(utc(12, 0))).toBe(true); // 06:00
    expect(dentroDeHorario(utc(11, 59))).toBe(false); // 05:59
    expect(dentroDeHorario(utc(3, 0))).toBe(true); // 21:00
    expect(dentroDeHorario(utc(3, 1))).toBe(false); // 21:01
  });

  it("detecta otra salida viva del mismo operador cerca, y no las canceladas ni lejanas", () => {
    const agenda = [
      { id: "a", operadorId: "op1", estado: "programada", fechaMs: utc(20, 30) },
      { id: "b", operadorId: "op1", estado: "cancelada", fechaMs: utc(20, 0) },
      { id: "c", operadorId: "op1", estado: "programada", fechaMs: utc(23, 0) },
      { id: "d", operadorId: "op2", estado: "programada", fechaMs: utc(20, 0) },
    ];
    expect(hayConflicto(agenda, "operadorId", "op1", utc(20, 0), "x")).toBe(true);
    expect(hayConflicto(agenda.slice(1), "operadorId", "op1", utc(20, 0), "x")).toBe(false);
    expect(hayConflicto(agenda, "operadorId", "op1", utc(20, 30), "a")).toBe(false);
    expect(hayConflicto(agenda, "operadorId", "op3", utc(20, 0), "x")).toBe(false);
  });
});
