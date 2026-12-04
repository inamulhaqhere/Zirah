// The contract every hosted checkout provider satisfies. Nothing above this layer knows which
// gateway is in use: the service creates a session through the interface and settles it from a
// verified webhook, so adding a provider is one file and one env var.

export type CheckoutInput = {
  /** Amount to charge in major units (e.g. 12500.00 PKR). */
  amount: number;
  currency: string;
  description: string;
  customerEmail: string;
  /** Our own CheckoutSession token; it round-trips through the provider untouched. */
  reference: string;
  successUrl: string;
  cancelUrl: string;
  expiresAt: Date;
};

export type CreatedCheckout = {
  providerSessionId: string;
  url: string;
  expiresAt: Date;
};

export type VerifiedEventKind = "completed" | "expired" | "failed" | "other";

export type VerifiedEvent = {
  /** The provider's own event id. Unique per provider, so a retry is recognised as a duplicate. */
  eventId: string;
  type: string;
  kind: VerifiedEventKind;
  /** Our CheckoutSession token, when the provider echoes it back. */
  reference?: string;
  providerSessionId?: string;
  /** Charged amount in major units, when the provider reports one. */
  amount?: number;
  currency?: string;
  raw: unknown;
};

export type VerifyFailure = { ok: false; reason: string };
export type VerifySuccess = { ok: true; event: VerifiedEvent };
export type VerifyResult = VerifySuccess | VerifyFailure;

export interface CheckoutProvider {
  /** Stable key stored on CheckoutSession.provider and used in the webhook path. */
  readonly name: string;
  createCheckout(input: CheckoutInput): Promise<CreatedCheckout>;
  /** Verifies the signature over the raw body and maps the payload to our event shape. */
  verifyWebhook(rawBody: string, headers: Headers): Promise<VerifyResult>;
}

export class ProviderError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message);
    this.name = "ProviderError";
  }
}

/** Currencies with no minor unit; everything else here uses two decimals. */
const ZERO_DECIMAL = new Set(["JPY", "KRW", "VND", "CLP"]);

export function toMinorUnits(amount: number, currency: string): number {
  const factor = ZERO_DECIMAL.has(currency.toUpperCase()) ? 1 : 100;
  return Math.round(amount * factor);
}

export function fromMinorUnits(minor: number, currency: string): number {
  const factor = ZERO_DECIMAL.has(currency.toUpperCase()) ? 1 : 100;
  return minor / factor;
}
