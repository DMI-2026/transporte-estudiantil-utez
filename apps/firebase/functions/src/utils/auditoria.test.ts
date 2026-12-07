import { eventoDeAuditoria } from "./auditoria";

describe("auditoría de usuarios", () => {
  it("suspender una cuenta se registra como cambio de acceso", () => {
    const e = eventoDeAuditoria("usuarios", { rol: "estudiante", estadoVerificacion: "aprobada" }, { rol: "estudiante", estadoVerificacion: "aprobada", suspendido: true });
    expect(e?.accion).toBe("cambiar_acceso");
    expect(e?.datosNuevos).toEqual({ suspendido: true });
  });

  it("restablecer el acceso también se registra", () => {
    const e = eventoDeAuditoria("usuarios", { estadoVerificacion: "aprobada", suspendido: true }, { estadoVerificacion: "aprobada", suspendido: false });
    expect(e?.accion).toBe("cambiar_acceso");
    expect(e?.datosPrevios).toEqual({ suspendido: true });
  });

  it("aprobar sigue siendo un cambio de verificación y cambiar el rol, de rol", () => {
    expect(eventoDeAuditoria("usuarios", { estadoVerificacion: "pendiente" }, { estadoVerificacion: "aprobada" })?.accion).toBe("cambiar_verificacion");
    expect(eventoDeAuditoria("usuarios", { rol: "estudiante" }, { rol: "operador" })?.accion).toBe("cambiar_rol");
  });

  it("un cambio de teléfono no se audita", () => {
    expect(eventoDeAuditoria("usuarios", { telefono: "1" }, { telefono: "2" })).toBeNull();
  });
});
