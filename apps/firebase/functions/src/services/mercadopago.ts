// Servicio Mercado Pago - Wrapper tipado
import { createHmac, timingSafeEqual } from "node:crypto";
import { MercadoPagoConfig, Payment, PaymentRefund, Preference } from "mercadopago";
import { MercadoPagoPayment, MercadoPagoPreference } from "../models/pagos";

export class MercadoPagoService {
  private readonly preference: Preference;
  private readonly payment: Payment;
  private readonly refund: PaymentRefund;

  constructor() {
    const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
    if (!accessToken) {
      throw new Error("MERCADOPAGO_ACCESS_TOKEN no configurado en Functions config");
    }

    // Sin respuesta en 5 s se corta, para no colgar la función (#138).
    const client = new MercadoPagoConfig({ accessToken, options: { timeout: 5000 } });
    this.preference = new Preference(client);
    this.payment = new Payment(client);
    this.refund = new PaymentRefund(client);
  }

  async createPreference(params: {
    externalReference: string;
    amount: number;
    backUrls: { success: string; failure: string; pending: string };
  }): Promise<MercadoPagoPreference> {
    const respuesta = await this.preference.create({
      body: {
        external_reference: params.externalReference,
        items: [
          {
            id: params.externalReference,
            title: "Reserva de asiento transporte UTEZ",
            quantity: 1,
            unit_price: params.amount,
            currency_id: "MXN",
          },
        ],
        // Checkout Pro deja elegir el método en la página de Mercado Pago: no se
        // fuerza ninguno (un método predeterminado inexistente rechaza la preferencia).
        payment_methods: {
          installments: 1,
        },
        back_urls: params.backUrls,
        auto_return: "approved",
        notification_url: `https://us-central1-${process.env.GCLOUD_PROJECT}.cloudfunctions.net/mercadoPagoWebhook`,
      },
    });
    if (!respuesta.id || !respuesta.init_point) {
      throw new Error("Mercado Pago no devolvió la preferencia");
    }
    return {
      id: respuesta.id,
      init_point: respuesta.init_point,
      sandbox_init_point: respuesta.sandbox_init_point ?? "",
      external_reference: respuesta.external_reference ?? params.externalReference,
    };
  }

  async getPayment(paymentId: string): Promise<MercadoPagoPayment> {
    return (await this.payment.get({ id: paymentId })) as unknown as MercadoPagoPayment;
  }

  async createRefund(paymentId: string, amount?: number, idempotencyKey?: string): Promise<unknown> {
    return this.refund.create({
      payment_id: paymentId,
      ...(amount === undefined ? {} : { body: { amount } }),
      ...(idempotencyKey ? { requestOptions: { idempotencyKey } } : {}),
    });
  }

  static verifySignature(
    dataId: string,
    requestId: string,
    signature: string,
    secret: string,
    nowSeconds = Math.floor(Date.now() / 1000),
  ): boolean {
    const values = new Map(
      signature.split(",").map((part) => {
        const [key, value] = part.trim().split("=", 2);
        return [key, value];
      }),
    );
    const timestamp = values.get("ts");
    const receivedHash = values.get("v1");
    const timestampNumber = Number(timestamp);

    if (
      !timestamp ||
      !receivedHash ||
      !Number.isSafeInteger(timestampNumber) ||
      Math.abs(nowSeconds - timestampNumber) > 5 * 60
    ) {
      return false;
    }

    const manifest = `id:${dataId};request-id:${requestId};ts:${timestamp};`;
    const expectedHash = createHmac("sha256", secret).update(manifest).digest("hex");
    const expected = Buffer.from(expectedHash, "hex");
    const received = Buffer.from(receivedHash, "hex");

    return expected.length === received.length && timingSafeEqual(expected, received);
  }
}