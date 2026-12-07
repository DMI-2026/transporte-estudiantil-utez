import { rolPersonalValido } from "./cuentas";

describe("rolPersonalValido", () => {
  it("acepta administrador, operador y soporte", () => {
    for (const rol of ["administrador", "operador", "soporte"]) expect(rolPersonalValido(rol)).toBe(rol);
  });

  it("rechaza estudiante y valores raros", () => {
    for (const rol of ["estudiante", "", "Administrador", null, undefined, 5, {}]) {
      expect(rolPersonalValido(rol)).toBeNull();
    }
  });
});
