import { createHmac } from "node:crypto";
import { MercadoPagoService } from "./mercadopago";

describe("firma del webhook de Mercado Pago", () => {
  const secreto = "secreto-de-prueba";
  const ahora = 1_800_000_000;
  const firmar = (dataId: string, requestId: string, ts: number) => {
    const hash = createHmac("sha256", secreto).update(`id:${dataId};request-id:${requestId};ts:${ts};`).digest("hex");
    return `ts=${ts},v1=${hash}`;
  };

  it("acepta una firma válida y reciente", () => {
    expect(MercadoPagoService.verifySignature("123", "req-1", firmar("123", "req-1", ahora), secreto, ahora)).toBe(true);
  });

  it("rechaza firma alterada, otro pago o firma vieja", () => {
    expect(MercadoPagoService.verifySignature("999", "req-1", firmar("123", "req-1", ahora), secreto, ahora)).toBe(false);
    expect(MercadoPagoService.verifySignature("123", "req-1", "ts=1,v1=abcd", secreto, ahora)).toBe(false);
    expect(MercadoPagoService.verifySignature("123", "req-1", firmar("123", "req-1", ahora - 600), secreto, ahora)).toBe(false);
  });
});
