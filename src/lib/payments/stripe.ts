// Stripe Checkout over the REST API (form-encoded, no SDK). The webhook side verifies the
// `Stripe-Signature` header with HMAC-SHA256 over `${timestamp}.${rawBody}`, the same scheme
// Stripe documents, and rejects anything older than the tolerance window.
import { createHmac, timingSafeEqual } from "node:crypto";
import {
  ProviderError,
  fromMinorUnits,
  toMinorUnits,
  type CheckoutInput,
  type CheckoutProvider,
  type CreatedCheckout,
  type VerifyResult,
} from "./types";

const API_BASE = "https://api.stripe.com/v1";
const SIGNATURE_TOLERANCE_SECONDS = 300;

function signatureParts(header: string): { timestamp: string; signatures: string[] } | null {
  let timestamp = "";
  const signatures: string[] = [];
  for (const part of header.split(",")) {
    const [key, value] = part.split("=", 2).map((s) => s.trim());
    if (!key || !value) continue;
    if (key === "t") timestamp = value;
    if (key === "v1") signatures.push(value);
  }
  return timestamp && signatures.length > 0 ? { timestamp, signatures } : null;
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  return left.length === right.length && timingSafeEqual(left, right);
}

export function verifyStripeSignature(
  rawBody: string,
  header: string | null,
  secret: string,
  now: Date = new Date(),
): { ok: true } | { ok: false; reason: string } {
  if (!header) return { ok: false, reason: "Missing Stripe-Signature header." };
  const parts = signatureParts(header);
  if (!parts) return { ok: false, reason: "Malformed Stripe-Signature header." };
  const timestamp = Number(parts.timestamp);
  if (!Number.isFinite(timestamp)) return { ok: false, reason: "Non-numeric webhook timestamp." };
  if (Math.abs(now.getTime() / 1000 - timestamp) > SIGNATURE_TOLERANCE_SECONDS) {
    return { ok: false, reason: "Webhook timestamp is outside the tolerance window." };
  }
  const expected = createHmac("sha256", secret).update(`${parts.timestamp}.${rawBody}`, "utf8").digest("hex");
  if (!parts.signatures.some((candidate) => safeEqual(candidate, expected))) {
    return { ok: false, reason: "Signature mismatch." };
  }
  return { ok: true };
}

type StripeEvent = {
  id?: string;
  type?: string;
  data?: {
    object?: {
      id?: string;
      amount_total?: number | null;
      currency?: string | null;
      client_reference_id?: string | null;
      payment_status?: string | null;
      metadata?: Record<string, string> | null;
    };
  };
};

export function checkoutProvider(): CheckoutProvider | null {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secretKey || !webhookSecret) return null;

  return {
    name: "stripe",

    async createCheckout(input: CheckoutInput): Promise<CreatedCheckout> {
      const form = new URLSearchParams();
      form.set("mode", "payment");
      form.set("success_url", input.successUrl);
      form.set("cancel_url", input.cancelUrl);
      form.set("client_reference_id", input.reference);
      form.set("customer_email", input.customerEmail);
      form.set("expires_at", String(Math.floor(input.expiresAt.getTime() / 1000)));
      form.set("metadata[checkout_token]", input.reference);
      form.set("line_items[0][quantity]", "1");
      form.set("line_items[0][price_data][currency]", input.currency.toLowerCase());
      form.set("line_items[0][price_data][unit_amount]", String(toMinorUnits(input.amount, input.currency)));
      form.set("line_items[0][price_data][product_data][name]", input.description.slice(0, 200));

      const response = await fetch(`${API_BASE}/checkout/sessions`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${secretKey}`,
          "content-type": "application/x-www-form-urlencoded",
          "stripe-version": "2025-01-27.acacia",
        },
        body: form.toString(),
      });
      const body = (await response.json().catch(() => ({}))) as {
        id?: string;
        url?: string;
        expires_at?: number;
        error?: { message?: string };
      };
      if (!response.ok || !body.id || !body.url) {
        throw new ProviderError(body.error?.message || `Stripe refused the checkout session (HTTP ${response.status}).`);
      }
      return {
        providerSessionId: body.id,
        url: body.url,
        expiresAt: body.expires_at ? new Date(body.expires_at * 1000) : input.expiresAt,
      };
    },

    async verifyWebhook(rawBody: string, headers: Headers): Promise<VerifyResult> {
      const checked = verifyStripeSignature(rawBody, headers.get("stripe-signature"), webhookSecret);
      if (!checked.ok) return checked;

      let payload: StripeEvent;
      try {
        payload = JSON.parse(rawBody) as StripeEvent;
      } catch {
        return { ok: false, reason: "Webhook body is not JSON." };
      }
      if (!payload.id || !payload.type) return { ok: false, reason: "Webhook body has no event id or type." };

      const object = payload.data?.object ?? {};
      const currency = object.currency ? object.currency.toUpperCase() : undefined;
      const amount =
        typeof object.amount_total === "number" && currency ? fromMinorUnits(object.amount_total, currency) : undefined;
      const reference = object.metadata?.checkout_token || object.client_reference_id || undefined;

      let kind: "completed" | "expired" | "failed" | "other" = "other";
      if (payload.type === "checkout.session.completed" || payload.type === "checkout.session.async_payment_succeeded") {
        // A completed session can still be unpaid (delayed methods); only paid money settles.
        kind = object.payment_status && object.payment_status !== "paid" ? "other" : "completed";
      } else if (payload.type === "checkout.session.expired") {
        kind = "expired";
      } else if (payload.type === "checkout.session.async_payment_failed") {
        kind = "failed";
      }

      return {
        ok: true,
        event: {
          eventId: payload.id,
          type: payload.type,
          kind,
          reference,
          providerSessionId: object.id,
          amount,
          currency,
          raw: payload,
        },
      };
    },
  };
}
