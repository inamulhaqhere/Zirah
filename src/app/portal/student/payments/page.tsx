import type { Metadata } from "next";
import Link from "next/link";
import { Check, CircleDollarSign, CreditCard, Hourglass } from "lucide-react";
import { Card, CardBody, CardHeader, EmptyState, PortalPage } from "@/components/ui";
import { Deferred, LoadError, StatusBadge } from "@/components/portal";
import { PaymentClaimForm } from "@/components/portal/payment-claim-form";
import { PayOnlineButton } from "@/components/portal/pay-online-button";
import { CheckoutReturnBanner, type CheckoutReturnBannerProps } from "@/components/portal/checkout-return-banner";
import { checkoutAvailability } from "@/lib/services/checkout";
import { listPaymentAccounts } from "@/lib/services/payment-accounts";
import { PaymentAccountsPanel } from "@/components/public/payment-accounts-panel";
import { formatDate, formatMoney } from "@/lib/client/format";
import { load, sessionUser } from "@/lib/client/server";
import { rowsOf } from "@/lib/client/api";

export const metadata: Metadata = { title: "Payments" };

interface PaymentRow {
  id: string;
  status: string;
  paymentStatus: string;
  enrolledAt: string | null;
  course: { id: string; title: string; code: string; slug: string; thumbnailUrl: string | null };
  amountDue: number;
  amountPaid: number;
  balance: number;
  payments: Array<{
    id: string;
    amount: number;
    currency: string;
    provider: string;
    status: string;
    reference: string | null;
    verifiedAt: string | null;
    createdAt: string;
    receipt: { id: string; fileName: string } | null;
  }>;
}

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string; cancelled?: string }>;
}) {
  const params = await searchParams;
  const checkoutToken = typeof params.checkout === "string" ? params.checkout : null;
  const cancelled = params.cancelled === "1";
  return (
    <Deferred>
      <Payments checkoutToken={checkoutToken} cancelled={cancelled} />
    </Deferred>
  );
}

type StepState = "done" | "current" | "todo";

function timelineOf(payment: PaymentRow["payments"][number]): Array<{ label: string; detail: string; state: StepState }> {
  const verified = Boolean(payment.verifiedAt) || payment.status === "VERIFIED";
  const rejected = payment.status === "REJECTED";
  return [
    { label: "Slip recorded", detail: formatDate(payment.createdAt), state: "done" },
    {
      label: "Under review",
      detail: rejected ? "Academic team asked for a new slip" : verified ? "Checked and accepted" : "Usually within one working day",
      state: verified || rejected ? "done" : "current",
    },
    {
      label: "Seat confirmed",
      detail: verified ? `Verified ${formatDate(payment.verifiedAt ?? payment.createdAt)}` : "Updates the moment the fee is accepted",
      state: verified ? "done" : "todo",
    },
  ];
}

async function Payments({ checkoutToken, cancelled }: { checkoutToken: string | null; cancelled: boolean }) {
  const user = await sessionUser();
  const timeZone = user?.timezone ?? null;
  const result = await load<unknown[]>("/api/student/payments");
  const rows = result.ok ? rowsOf<PaymentRow>(result.data) : [];
  const availability = checkoutAvailability();
  const accounts = await listPaymentAccounts();
  const checkout = checkoutToken
    ? await load<{ status: CheckoutReturnBannerProps["status"]; courseTitle: string; amount: number; currency: string; failureReason: string | null }>(
        `/api/student/checkout/${checkoutToken}`,
      )
    : null;
  const totalDue = rows.reduce((sum, row) => sum + row.amountDue, 0);
  const totalPaid = rows.reduce((sum, row) => sum + row.amountPaid, 0);
  const totalBalance = rows.reduce((sum, row) => sum + row.balance, 0);
  const openRows = rows.filter((row) => row.balance > 0);

  return (
    <PortalPage title="Payments" description="What is due on each course, what you have paid, and where a transfer stands.">
      {checkout?.ok ? (
        <CheckoutReturnBanner
          status={checkout.data.status}
          courseTitle={checkout.data.courseTitle}
          amount={`${checkout.data.currency} ${checkout.data.amount.toLocaleString("en-PK")}`}
          cancelled={cancelled}
          failureReason={checkout.data.failureReason}
        />
      ) : null}
      {!result.ok ? (
        <LoadError error={result.error} />
      ) : rows.length === 0 ? (
        <EmptyState
          art="payments"
          icon={CreditCard}
          title="Nothing to pay yet"
          description="When you enroll in a course, its fee and payment status appear here."
        />
      ) : (
        <div className="flex flex-col gap-5">
          {/* One figure answers the question the page exists for. */}
          <section className="desk-hero relative overflow-hidden p-6 sm:p-8" aria-labelledby="balance-heading">
            <p className="desk-section-label">Outstanding balance</p>
            <p id="balance-heading" className="desk-figure mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">
              {formatMoney(totalBalance)}
            </p>
            <p className="mt-2 max-w-md text-sm text-ink-600">
              {totalBalance > 0
                ? `Across ${openRows.length} ${openRows.length === 1 ? "enrollment" : "enrollments"}, out of ${formatMoney(totalDue)} in course fees.`
                : `All ${formatMoney(totalDue)} in course fees are verified. Nothing left to pay.`}
            </p>
            <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3 border-t border-line pt-4 text-sm">
              <div>
                <dt className="text-xs text-muted">Course fees</dt>
                <dd className="desk-figure mt-0.5 font-semibold">{formatMoney(totalDue)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Verified paid</dt>
                <dd className="desk-figure mt-0.5 font-semibold">{formatMoney(totalPaid)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Enrollments</dt>
                <dd className="desk-figure mt-0.5 font-semibold">{rows.length}</dd>
              </div>
            </dl>
          </section>

          {rows.map((row) => (
            <Card key={row.id}>
              <CardHeader className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-semibold text-ink">
                    <Link href={`/portal/student/courses/${row.course.id}`} className="underline-offset-4 hover:underline">
                      {row.course.title}
                    </Link>
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    {row.course.code}
                    {row.enrolledAt ? ` · enrolled ${formatDate(row.enrolledAt, timeZone)}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={row.status} />
                  <StatusBadge status={row.paymentStatus} />
                </div>
              </CardHeader>
              <CardBody className="flex flex-col gap-4">
                <dl className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-muted">Course fee</dt>
                    <dd className="desk-figure mt-1 font-semibold text-ink">{formatMoney(row.amountDue)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-muted">Verified paid</dt>
                    <dd className="desk-figure mt-1 font-semibold text-ink">{formatMoney(row.amountPaid)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-muted">Balance due</dt>
                    <dd className="desk-figure mt-1 font-semibold text-ink">{formatMoney(row.balance)}</dd>
                  </div>
                </dl>

                {row.payments.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-ink">Recorded payments</h3>
                    <ul className="mt-2 flex flex-col gap-3">
                      {row.payments.map((payment) => (
                        <li key={payment.id} className="rounded-card border border-line bg-mist/50 px-4 py-3 text-sm text-ink">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="desk-figure">
                              {formatMoney(payment.amount, payment.currency)} · {payment.provider.replaceAll("_", " ").toLowerCase()}
                              {payment.reference ? ` · ${payment.reference}` : ""}
                            </span>
                            <StatusBadge status={payment.status} size="sm" />
                          </div>

                          {/* Verification timeline: where the slip actually stands. */}
                          <ol className="mt-3 flex flex-col gap-2 sm:flex-row sm:gap-0" aria-label="Verification progress">
                            {timelineOf(payment).map((step, index) => (
                              <li key={step.label} className="flex flex-1 items-start gap-2 sm:flex-col sm:gap-1">
                                <span className="flex items-center gap-2">
                                  <span
                                    aria-hidden
                                    className={
                                      "inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold " +
                                      (step.state === "done"
                                        ? "bg-accent text-white"
                                        : step.state === "current"
                                          ? "border border-accent text-accent"
                                          : "border border-line text-muted")
                                    }
                                  >
                                    {step.state === "done" ? <Check className="size-3" strokeWidth={3} /> : index + 1}
                                  </span>
                                  <span className={step.state === "todo" ? "text-xs font-medium text-muted" : "text-xs font-semibold text-ink"}>
                                    {step.label}
                                  </span>
                                </span>
                                <span className="text-xs leading-5 text-muted sm:pl-7">{step.detail}</span>
                              </li>
                            ))}
                          </ol>

                          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                            {payment.receipt ? (
                              <a
                                href={`/api/files/${payment.receipt.id}`}
                                className="font-semibold text-accent underline underline-offset-4"
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                Open receipt · {payment.receipt.fileName}
                              </a>
                            ) : (
                              <span className="inline-flex items-center gap-1">
                                <Hourglass className="size-3.5" aria-hidden /> No slip attached
                              </span>
                            )}
                            <span>{payment.verifiedAt ? `verified ${formatDate(payment.verifiedAt, timeZone)}` : "waiting for the academic team"}</span>
                            <Link
                              href={`/portal/student/payments/${payment.id}/receipt`}
                              className="font-semibold text-accent underline underline-offset-4"
                            >
                              Printable receipt
                            </Link>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {row.balance > 0 ? (
                  <div className="flex flex-col gap-4">
                    {availability.configured && availability.provider ? (
                      <div className="rounded-card border border-accent/30 bg-accent-soft/40 p-4">
                        <h3 className="flex items-center gap-2 font-semibold text-ink">
                          <CreditCard className="size-4 text-accent" aria-hidden /> Pay online
                        </h3>
                        <p className="mt-1 mb-3 text-sm text-muted">
                          Pay the {formatMoney(row.balance)} balance now. Your seat is confirmed automatically once the provider reports
                          the payment; no slip needs reviewing.
                        </p>
                        <PayOnlineButton
                          enrollmentId={row.id}
                          amount={row.balance}
                          currency={availability.currency}
                          provider={availability.provider}
                        />
                      </div>
                    ) : null}
                    <div className="rounded-card border border-line p-4">
                      <h3 className="flex items-center gap-2 font-semibold text-ink">
                        <CircleDollarSign className="size-4 text-accent" aria-hidden /> Already transferred the fee?
                      </h3>
                      <p className="mt-1 mb-3 text-sm text-muted">
                        Transfer into one of the accounts below, then record it here with its reference and slip. The academic team
                        verifies it, then your seat is confirmed.
                      </p>
                      {accounts.length > 0 ? (
                        <PaymentAccountsPanel
                          accounts={accounts}
                          title="ZIRAH accounts"
                          intro="Use only these accounts and put the course name in the transfer reference."
                          className="mb-4"
                        />
                      ) : null}
                      <PaymentClaimForm enrollmentId={row.id} courseTitle={row.course.title} balance={row.balance} accounts={accounts} />
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-success-700">Paid in full. Nothing left to do.</p>
                )}
              </CardBody>
            </Card>
          ))}
        </div>
      )}
    </PortalPage>
  );
}
