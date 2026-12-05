// Firma de los pases de abordaje (#144).
import { createHmac, randomBytes, timingSafeEqual } from "crypto";

/** Clave aleatoria por salida. Vive solo en `salidas/{id}/privado/qr`. */
export function nuevaClaveFirma(): string {
  return randomBytes(32).toString("base64url");
}

/** Firma HMAC-SHA256 de un pase: liga la reserva con su salida. */
export function firmarPase(clave: string, reservaId: string, salidaId: string): string {
  return createHmac("sha256", clave).update(`${reservaId}|${salidaId}`).digest("base64url");
}

/** Payload del QR del estudiante: `{reservaId}|{salidaId}|{firma}`. */
export function paseFirmado(clave: string, reservaId: string, salidaId: string): string {
  return `${reservaId}|${salidaId}|${firmarPase(clave, reservaId, salidaId)}`;
}

/**
 * Verifica un pase escaneado contra la reserva y la salida solicitadas.
 * Exige los tres campos y compara la firma en tiempo constante.
 */
export function verificarPase(
  clave: string,
  qrScaneado: string,
  reservaId: string,
  salidaId: string,
): "valido" | "malformado" | "otraReserva" | "firmaInvalida" {
  const partes = qrScaneado.split("|");
  if (partes.length !== 3 || partes.some((p) => !p)) return "malformado";
  const [reserva, salida, firma] = partes;
  if (reserva !== reservaId || salida !== salidaId) return "otraReserva";
  const esperada = Buffer.from(firmarPase(clave, reservaId, salidaId));
  const recibida = Buffer.from(firma);
  if (recibida.length !== esperada.length || !timingSafeEqual(recibida, esperada)) {
    return "firmaInvalida";
  }
  return "valido";
}
