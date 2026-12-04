"use client";

// The academy's receiving accounts exactly as a student needs them: copyable numbers, the QR, the
// instructions and the safety line. Rendered on /apply, the resume page and the student payments page.
import { useState } from "react";
import { Check, Copy, Landmark, QrCode, ShieldCheck } from "lucide-react";
import { PAYMENT_SAFETY_LINE, type PaymentAccount } from "@/lib/validation/payment-accounts";
import { cn } from "@/components/ui/cn";

function CopyRow({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex items-start justify-between gap-3 border-t border-line py-2 first:border-t-0 first:pt-0">
      <div className="min-w-0">
        <dt className="text-xs uppercase tracking-wide text-muted">{label}</dt>
        <dd className={cn("break-words text-sm font-medium text-ink", mono && "font-mono")}>{value}</dd>
      </div>
      <button
        type="button"
        onClick={copy}
        className="mt-1 inline-flex shrink-0 items-center gap-1 rounded-full border border-line bg-surface px-2 py-1 text-xs font-medium text-muted transition-colors hover:border-ink-400 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        aria-label={`Copy ${label.toLowerCase()}`}
      >
        {copied ? <Check className="size-3" aria-hidden /> : <Copy className="size-3" aria-hidden />}
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

export function PaymentAccountsPanel({
  accounts,
  title = "Where to send the fee",
  intro,
  className,
}: {
  accounts: PaymentAccount[];
  title?: string;
  intro?: string;
  className?: string;
}) {
  if (accounts.length === 0) return null;

  return (
    <section className={cn("flex flex-col gap-3", className)} aria-labelledby="payment-accounts-heading">
      <div>
        <h2 id="payment-accounts-heading" className="font-display text-lg font-semibold text-ink">
          {title}
        </h2>
        <p className="text-sm text-muted">
          {intro ?? "Pay into one of these accounts, then send us the transfer slip. These are the only accounts we use."}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {accounts.map((account) => (
          <article key={account.id} className="rounded-2xl border border-line bg-surface p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex size-8 items-center justify-center rounded-full bg-accent-soft text-accent-fg">
                  <Landmark className="size-4" aria-hidden />
                </span>
                <div>
                  <p className="font-semibold text-ink">{account.label}</p>
                  <p className="text-xs text-muted">
                    {account.bankName}
                    {account.branch ? ` · ${account.branch}` : ""}
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-mist px-2 py-0.5 text-xs font-semibold text-ink">{account.currency}</span>
            </div>

            <dl className="mt-3">
              <CopyRow label="Account title" value={account.accountTitle} />
              <CopyRow label="Account / IBAN" value={account.accountNumber} mono />
            </dl>

            {account.instructions ? <p className="mt-2 rounded-lg bg-mist px-3 py-2 text-xs text-muted">{account.instructions}</p> : null}

            {account.qrAssetId ? (
              <div className="mt-3 flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/public/assets/${account.qrAssetId}`}
                  alt={`QR code for ${account.bankName} account ${account.label}`}
                  className="size-20 rounded-lg border border-line bg-white object-contain p-1"
                />
                <p className="flex items-center gap-1 text-xs text-muted">
                  <QrCode className="size-3.5" aria-hidden /> Scan in your bank app
                </p>
              </div>
            ) : null}
          </article>
        ))}
      </div>

      <p className="flex items-start gap-2 rounded-lg border border-border bg-accent-soft px-3 py-2 text-xs font-medium text-ink">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden /> {PAYMENT_SAFETY_LINE}
      </p>
    </section>
  );
}
