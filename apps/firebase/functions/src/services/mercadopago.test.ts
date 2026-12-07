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

describe("preferencia de pago", () => {
  it("no fuerza un método de pago: Checkout Pro lo deja elegir", async () => {
    process.env.MERCADOPAGO_ACCESS_TOKEN = "TEST-token";
    const servicio = new MercadoPagoService();
    let cuerpo: Record<string, unknown> | undefined;
    (servicio as unknown as { preference: { create: (a: { body: Record<string, unknown> }) => unknown } }).preference = {
      create: async (a) => {
        cuerpo = a.body;
        return { id: "pref-1", init_point: "https://mp.test/init", external_reference: "r1" };
      },
    };
    const urls = { success: "https://x/e", failure: "https://x/f", pending: "https://x/p" };
    const pref = await servicio.createPreference({ externalReference: "r1", amount: 20, backUrls: urls });
    expect(pref.id).toBe("pref-1");
    expect(JSON.stringify(cuerpo)).not.toContain("default_payment_method_id");
    expect((cuerpo?.payment_methods as Record<string, unknown>).installments).toBe(1);
  });
});
