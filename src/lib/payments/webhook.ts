// Generic hosted-checkout provider: for a gateway (or a small middleware in front of a local
// provider such as Safepay or JazzCash) that speaks one documented JSON shape. Both directions
// are signed with PAYMENT_WEBHOOK_SECRET, HMAC-SHA256 over the raw body.
import { createHmac, timingSafeEqual } from "node:crypto";
import {
  ProviderError,
  type CheckoutInput,
  type CheckoutProvider,
  type CreatedCheckout,
  type VerifyResult,
} from "./types";

export const SIGNATURE_HEADER = "x-zirah-signature";

export function signBody(rawBody: string, secret: string): string {
  return createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
}

export function verifyBodySignature(rawBody: string, header: string | null, secret: string): boolean {
  if (!header) return false;
  const provided = header.startsWith("sha256=") ? header.slice("sha256=".length) : header;
  const expected = signBody(rawBody, secret);
  const left = Buffer.from(provided.trim().toLowerCase(), "utf8");
  const right = Buffer.from(expected, "utf8");
  return left.length === right.length && timingSafeEqual(left, right);
}

type GatewayEvent = {
  id?: string;
  type?: string;
  data?: {
    reference?: string;
    sessionId?: string;
    amount?: number;
    currency?: string;
  };
};

export function checkoutProvider(): CheckoutProvider | null {
  const endpoint = process.env.PAYMENT_CHECKOUT_WEBHOOK_URL;
  const secret = process.env.PAYMENT_WEBHOOK_SECRET;
  if (!endpoint || !secret) return null;

  return {
    name: "webhook",

    async createCheckout(input: CheckoutInput): Promise<CreatedCheckout> {
      const body = JSON.stringify({
        amount: input.amount,
        currency: input.currency,
        description: input.description,
        reference: input.reference,
        customerEmail: input.customerEmail,
        successUrl: input.successUrl,
        cancelUrl: input.cancelUrl,
        expiresAt: input.expiresAt.toISOString(),
      });
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json", [SIGNATURE_HEADER]: `sha256=${signBody(body, secret)}` },
        body,
      });
      const parsed = (await response.json().catch(() => ({}))) as {
        id?: string;
        url?: string;
        expiresAt?: string;
        error?: string;
      };
      if (!response.ok || !parsed.id || !parsed.url) {
        throw new ProviderError(parsed.error || `The payment gateway refused the checkout (HTTP ${response.status}).`);
      }
      return {
        providerSessionId: parsed.id,
        url: parsed.url,
        expiresAt: parsed.expiresAt ? new Date(parsed.expiresAt) : input.expiresAt,
      };
    },

    async verifyWebhook(rawBody: string, headers: Headers): Promise<VerifyResult> {
      if (!verifyBodySignature(rawBody, headers.get(SIGNATURE_HEADER), secret)) {
        return { ok: false, reason: "Signature mismatch." };
      }
      let payload: GatewayEvent;
      try {
        payload = JSON.parse(rawBody) as GatewayEvent;
      } catch {
        return { ok: false, reason: "Webhook body is not JSON." };
      }
      if (!payload.id || !payload.type) return { ok: false, reason: "Webhook body has no id or type." };

      const kind =
        payload.type === "checkout.completed" || payload.type === "payment.succeeded"
          ? "completed"
          : payload.type === "checkout.expired"
            ? "expired"
            : payload.type === "payment.failed"
              ? "failed"
              : "other";

      return {
        ok: true,
        event: {
          eventId: payload.id,
          type: payload.type,
          kind,
          reference: payload.data?.reference,
          providerSessionId: payload.data?.sessionId,
          amount: typeof payload.data?.amount === "number" ? payload.data.amount : undefined,
          currency: payload.data?.currency?.toUpperCase(),
          raw: payload,
        },
      };
    },
  };
}
