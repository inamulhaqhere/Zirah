import { createHmac } from "node:crypto";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { verifyStripeSignature, checkoutProvider as stripe } from "../stripe";
import { checkoutProvider as gateway, signBody } from "../webhook";
import { toMinorUnits } from "../types";

function stripeHeader(body: string, secret: string, timestamp = Math.floor(Date.now() / 1000)): string {
  const signature = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
  return `t=${timestamp},v1=${signature}`;
}

describe("stripe webhook verification", () => {
  const secret = "whsec_test_secret";

  it("accepts a correctly signed body", () => {
    const body = JSON.stringify({ id: "evt_1" });
    expect(verifyStripeSignature(body, stripeHeader(body, secret), secret)).toEqual({ ok: true });
  });

  it("rejects a body changed after signing", () => {
    const body = JSON.stringify({ id: "evt_1" });
    const header = stripeHeader(body, secret);
    expect(verifyStripeSignature(`${body} `, header, secret)).toMatchObject({ ok: false });
  });

  it("rejects a stale timestamp", () => {
    const body = JSON.stringify({ id: "evt_1" });
    const old = Math.floor(Date.now() / 1000) - 3600;
    expect(verifyStripeSignature(body, stripeHeader(body, secret, old), secret)).toMatchObject({ ok: false });
  });

  it("maps a paid completed session to our event shape", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_123");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);
    const body = JSON.stringify({
      id: "evt_42",
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_test_9",
          amount_total: 1250000,
          currency: "pkr",
          payment_status: "paid",
          metadata: { checkout_token: "tok_abc" },
        },
      },
    });
    const headers = new Headers({ "stripe-signature": stripeHeader(body, secret) });
    const result = await stripe()!.verifyWebhook(body, headers);
    expect(result).toMatchObject({
      ok: true,
      event: {
        eventId: "evt_42",
        kind: "completed",
        reference: "tok_abc",
        providerSessionId: "cs_test_9",
        amount: 12500,
        currency: "PKR",
      },
    });
  });
});

describe("generic gateway webhook verification", () => {
  const secret = "gateway_secret";

  beforeEach(() => {
    vi.stubEnv("PAYMENT_CHECKOUT_WEBHOOK_URL", "https://gateway.example/checkout");
    vi.stubEnv("PAYMENT_WEBHOOK_SECRET", secret);
  });

  it("rejects an unsigned delivery", async () => {
    const body = JSON.stringify({ id: "e1", type: "payment.succeeded" });
    expect(await gateway()!.verifyWebhook(body, new Headers())).toMatchObject({ ok: false });
  });

  it("accepts a signed delivery and maps the reference", async () => {
    const body = JSON.stringify({
      id: "e1",
      type: "payment.succeeded",
      data: { reference: "tok_xyz", sessionId: "gs_1", amount: 5000 },
    });
    const headers = new Headers({ "x-zirah-signature": `sha256=${signBody(body, secret)}` });
    const result = await gateway()!.verifyWebhook(body, headers);
    expect(result).toMatchObject({
      ok: true,
      event: { eventId: "e1", kind: "completed", reference: "tok_xyz", amount: 5000 },
    });
  });
});

describe("money helpers", () => {
  it("converts to minor units with rounding", () => {
    expect(toMinorUnits(12500, "PKR")).toBe(1250000);
    expect(toMinorUnits(0.1 + 0.2, "USD")).toBe(30);
    expect(toMinorUnits(500, "JPY")).toBe(500);
  });
});
