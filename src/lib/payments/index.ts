// Provider registry. PAYMENT_PROVIDER picks one explicitly (stripe | webhook); when it is unset
// the first provider whose credentials are present wins, and with none configured the site keeps
// the manual bank-transfer flow and never renders an online-pay button.
import type { CheckoutProvider } from "./types";
import { checkoutProvider as stripeProvider } from "./stripe";
import { checkoutProvider as webhookProvider } from "./webhook";

const BUILDERS: Record<string, () => CheckoutProvider | null> = {
  stripe: stripeProvider,
  webhook: webhookProvider,
};

/** Name of the provider students would use right now, or null when online payment is off. */
export function activeProviderName(): string | null {
  const configured = process.env.PAYMENT_PROVIDER?.trim().toLowerCase();
  if (configured && configured !== "off") {
    return BUILDERS[configured]?.() ? configured : null;
  }
  for (const [name, build] of Object.entries(BUILDERS)) {
    if (build()) return name;
  }
  return null;
}

export function providerFor(name: string): CheckoutProvider | null {
  return BUILDERS[name]?.() ?? null;
}

export function activeProvider(): CheckoutProvider | null {
  const name = activeProviderName();
  return name ? providerFor(name) : null;
}

export type { CheckoutProvider } from "./types";
