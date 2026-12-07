// Baja de cuenta ARCO (#145): qué pasa con cada dato del usuario.

/** Marca que reemplaza el uid en registros que se conservan por contabilidad. */
import { ESTADO_SALIDA } from "../constants";
export const CUENTA_ELIMINADA = "cuenta-eliminada";

/** Carpetas de Storage con archivos del usuario. */
export function carpetasDeUsuario(uid: string): string[] {
  return [`credenciales/${uid}/`, `expedientes/${uid}/`, `reportes/${uid}/`];
}

/** Una reserva vigente de una salida que no ha salido libera su asiento. */
export function reservaLiberaAsiento(estadoReserva: unknown, estadoSalida: unknown): boolean {
  return (estadoReserva === "pendientePago" || estadoReserva === "reservada") && estadoSalida === ESTADO_SALIDA.programada;
}

/** Un pago aprobado de una reserva que se cancela queda para reembolso. */
export function pagoRequiereReembolso(estadoPago: unknown, liberaAsiento: boolean): boolean {
  return estadoPago === "aprobado" && liberaAsiento;
}

/** Auth ya borrado no es error: la baja se puede reintentar. */
export function esUsuarioInexistente(error: unknown): boolean {
  return (error as { code?: unknown } | null)?.code === "auth/user-not-found";
}
