"use client";

// Starts a hosted checkout and hands the browser to the provider. Nothing is charged here: the
// enrollment only becomes paid when the provider's signed webhook reaches /api/webhooks/payments.
import { useState } from "react";
import { CreditCard, ExternalLink } from "lucide-react";
import { Button, FormMessage } from "@/components/ui";
import { apiSend, errorMessage } from "@/lib/client/api";

export interface PayOnlineButtonProps {
  enrollmentId: string;
  amount: number;
  currency: string;
  provider: string;
}

const PROVIDER_LABELS: Record<string, string> = { stripe: "card", webhook: "gateway" };

export function PayOnlineButton({ enrollmentId, amount, currency, provider }: PayOnlineButtonProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setPending(true);
    setError(null);
    try {
      const session = await apiSend<{ url: string }>(`/api/student/payments/${enrollmentId}/checkout`, "POST", {});
      window.location.assign(session.url);
    } catch (caught) {
      setError(errorMessage(caught));
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Button type="button" onClick={start} loading={pending} loadingText="Opening secure checkout">
        <CreditCard className="size-4" aria-hidden />
        {pending ? "Opening secure checkout…" : `Pay ${currency} ${amount.toLocaleString("en-PK")} online`}
      </Button>
      <p className="flex items-center gap-1 text-xs text-muted">
        <ExternalLink className="size-3" aria-hidden />
        Secure {PROVIDER_LABELS[provider] ?? provider} checkout. Your seat is confirmed automatically once the payment clears.
      </p>
      {error && <FormMessage type="error">{error}</FormMessage>}
    </div>
  );
}
