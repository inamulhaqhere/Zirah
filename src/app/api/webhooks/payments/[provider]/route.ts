// Payment-provider webhook: the only writer of money on this path. The signature is verified over
// the raw body before anything is parsed, and the unique (provider, eventId) row makes a provider
// retry a no-op. Always answers 2xx once the delivery is authentic, so the provider stops retrying.
import { NextResponse, connection } from "next/server";
import { providerFor } from "@/lib/payments";
import { settleWebhookEvent } from "@/lib/services/checkout";
import { logEvent } from "@/lib/observability/logger";

export async function POST(req: Request, ctx: { params: Promise<{ provider: string }> }) {
  await connection();
  const { provider: name } = await ctx.params;
  const provider = providerFor(name);
  if (!provider) return NextResponse.json({ error: "unknown_provider" }, { status: 404 });

  const rawBody = await req.text();
  const verified = await provider.verifyWebhook(rawBody, req.headers);
  if (!verified.ok) {
    logEvent("warn", "payment.webhook.rejected", { provider: name, reason: verified.reason });
    return NextResponse.json({ error: "invalid_signature", reason: verified.reason }, { status: 400 });
  }

  try {
    const outcome = await settleWebhookEvent(name, verified.event);
    return NextResponse.json({ received: true, outcome });
  } catch (error) {
    logEvent("error", "payment.webhook.failed", {
      provider: name,
      eventId: verified.event.eventId,
      error: error instanceof Error ? error.message : String(error),
    });
    // 500 lets an authentic delivery be retried after a transient database failure; the
    // event-id row makes the retry safe.
    return NextResponse.json({ error: "processing_failed" }, { status: 500 });
  }
}
