import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Printer } from "lucide-react";
import { requireSession } from "@/lib/rbac/guard";
import { paymentReceipt } from "@/lib/services/student-portal";
import { formatDate, formatMoney } from "@/lib/client/format";

export const metadata: Metadata = { title: "Payment receipt" };

/**
 * A printable record of one payment. It prints as a plain A4 sheet: the portal chrome hides itself
 * under `@media print`, so the same page is the PDF if a student prints to PDF.
 */
export default async function PaymentReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireSession();
  const { id } = await params;
  const receipt = await paymentReceipt(user, id).catch(() => null);
  if (!receipt) notFound();

  const verified = receipt.status === "VERIFIED";

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8 print:max-w-none print:px-0 print:py-0">
      <div className="mb-6 flex items-center justify-between print-hide">
        <Link href="/portal/student/payments" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-accent">
          <ArrowLeft className="size-4" aria-hidden /> Back to payments
        </Link>
        <a
          href="#print"
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-text hover:border-accent/60"
        >
          <Printer className="size-4" aria-hidden /> Print
        </a>
      </div>

      <article className="rounded-card border border-border bg-surface p-8 print:border-0 print:p-0">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-subtle">ZIRAH Academy</p>
            <h1 className="mt-1 font-display text-2xl font-semibold text-text">Payment receipt</h1>
            <p className="mt-1 text-sm text-muted">
              {verified ? "Verified by the academic team" : "Recorded, awaiting verification"}
            </p>
          </div>
          <dl className="text-right text-sm">
            <dt className="text-subtle">Receipt</dt>
            <dd className="font-mono text-text">{receipt.id.slice(-10).toUpperCase()}</dd>
            <dt className="mt-2 text-subtle">Date</dt>
            <dd className="text-text">{formatDate(receipt.createdAt)}</dd>
          </dl>
        </header>

        <section className="grid gap-6 py-6 sm:grid-cols-2">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-subtle">Student</h2>
            <p className="mt-1 text-sm font-medium text-text">{receipt.studentName}</p>
            <p className="text-sm text-muted">{receipt.studentEmail}</p>
          </div>
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-subtle">Course</h2>
            <p className="mt-1 text-sm font-medium text-text">{receipt.course}</p>
            <p className="text-sm text-muted">
              {receipt.courseCode} · enrollment {receipt.enrollmentReference}
            </p>
          </div>
        </section>

        <table className="w-full text-sm">
          <thead>
            <tr className="border-y border-border text-left text-xs uppercase tracking-wide text-subtle">
              <th className="py-2 font-medium">Description</th>
              <th className="py-2 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-border">
              <td className="py-3 text-text">
                Fee payment{receipt.reference ? <span className="block text-xs text-muted">Transfer reference {receipt.reference}</span> : null}
                {receipt.accountLabel ? <span className="block text-xs text-muted">Paid into {receipt.accountLabel}</span> : null}
              </td>
              <td className="py-3 text-right font-medium tabular-nums text-text">{formatMoney(receipt.amount, receipt.currency)}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td className="pt-3 text-right font-semibold text-text">Total</td>
              <td className="pt-3 text-right font-display text-lg font-semibold tabular-nums text-text">{formatMoney(receipt.amount, receipt.currency)}</td>
            </tr>
          </tfoot>
        </table>

        {receipt.notes ? <p className="mt-4 rounded-lg bg-mist px-3 py-2 text-sm text-muted">{receipt.notes}</p> : null}

        <footer className="mt-8 border-t border-border pt-4 text-xs leading-relaxed text-subtle">
          <p>
            {verified
              ? `Verified ${receipt.verifiedAt ? formatDate(receipt.verifiedAt) : "by the academic team"}. This receipt confirms the fee was received for the course above.`
              : "This payment has been recorded and is still being checked. Keep this page; it becomes a verified receipt once the academic team confirms the transfer."}
          </p>
          <p className="mt-2">
            ZIRAH never asks you to transfer money to any account that is not listed on your payments page.
          </p>
        </footer>
      </article>

      <span id="print" className="sr-only" />
    </div>
  );
}
