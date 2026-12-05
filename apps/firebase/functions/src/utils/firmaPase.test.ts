import { firmarPase, nuevaClaveFirma, paseFirmado, verificarPase } from "./firmaPase";

describe("pase de abordaje firmado (#144)", () => {
  const clave = nuevaClaveFirma();

  it("acepta el pase emitido para esa reserva y salida", () => {
    expect(verificarPase(clave, paseFirmado(clave, "r1", "s1"), "r1", "s1")).toBe("valido");
  });

  it("no acepta un pase copiado a otra reserva", () => {
    const firma = firmarPase(clave, "r1", "s1");
    expect(verificarPase(clave, `r2|s1|${firma}`, "r2", "s1")).toBe("firmaInvalida");
  });

  it("no acepta un pase de otra reserva o salida que la solicitada", () => {
    expect(verificarPase(clave, paseFirmado(clave, "r1", "s1"), "r2", "s1")).toBe("otraReserva");
    expect(verificarPase(clave, paseFirmado(clave, "r1", "s1"), "r1", "s2")).toBe("otraReserva");
  });

  it("no acepta un pase firmado con otra clave", () => {
    const pase = paseFirmado(nuevaClaveFirma(), "r1", "s1");
    expect(verificarPase(clave, pase, "r1", "s1")).toBe("firmaInvalida");
  });

  it("exige los tres campos", () => {
    const firma = firmarPase(clave, "r1", "s1");
    expect(verificarPase(clave, firma, "r1", "s1")).toBe("malformado");
    expect(verificarPase(clave, `s1|${firma}`, "r1", "s1")).toBe("malformado");
    expect(verificarPase(clave, `r1|s1|${firma}|x`, "r1", "s1")).toBe("malformado");
    expect(verificarPase(clave, "r1|s1|", "r1", "s1")).toBe("malformado");
  });

  it("rechaza firmas de otra longitud sin lanzar", () => {
    expect(verificarPase(clave, "r1|s1|corta", "r1", "s1")).toBe("firmaInvalida");
  });
});
