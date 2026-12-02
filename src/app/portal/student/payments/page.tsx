import type { Metadata } from "next";
import Link from "next/link";
import { CreditCard } from "lucide-react";
import { Card, CardBody, CardHeader, EmptyState, PortalPage } from "@/components/ui";
import { Deferred, LoadError, StatusBadge } from "@/components/portal";
import { PaymentClaimForm } from "@/components/portal/payment-claim-form";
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

export default function PaymentsPage() {
  return (
    <Deferred>
      <Payments />
    </Deferred>
  );
}

async function Payments() {
  const user = await sessionUser();
  const timeZone = user?.timezone ?? null;
  const result = await load<unknown[]>("/api/student/payments");

  return (
    <PortalPage title="Payments" description="What is due on each course, what you have paid, and where a transfer stands.">
      {!result.ok ? (
        <LoadError error={result.error} />
      ) : rowsOf<PaymentRow>(result.data).length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="Nothing to pay yet"
          description="When you enroll in a course, its fee and payment status appear here."
        />
      ) : (
        <div className="flex flex-col gap-4">
          {rowsOf<PaymentRow>(result.data).map((row) => (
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
                    <dd className="mt-1 font-semibold text-ink">{formatMoney(row.amountDue)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-muted">Verified paid</dt>
                    <dd className="mt-1 font-semibold text-ink">{formatMoney(row.amountPaid)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-muted">Balance due</dt>
                    <dd className="mt-1 font-semibold text-ink">{formatMoney(row.balance)}</dd>
                  </div>
                </dl>

                {row.payments.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-ink">Recorded payments</h3>
                    <ul className="mt-2 flex flex-col gap-2">
                      {row.payments.map((payment) => (
                        <li key={payment.id} className="rounded-card border border-line bg-mist/60 px-3 py-2 text-sm text-ink">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span>
                              {formatMoney(payment.amount, payment.currency)} · {payment.provider.replaceAll("_", " ").toLowerCase()}
                              {payment.reference ? ` · ${payment.reference}` : ""}
                            </span>
                            <StatusBadge status={payment.status} size="sm" />
                          </div>
                          <p className="mt-1 text-xs text-muted">
                            {payment.receipt ? (
                              <>
                                Receipt:{" "}
                                <a href={`/api/files/${payment.receipt.id}`} className="font-semibold text-accent underline underline-offset-4" target="_blank" rel="noopener noreferrer">
                                  {payment.receipt.fileName}
                                </a>
                              </>
                            ) : (
                              "No receipt attached"
                            )}
                            {" · "}
                            {payment.verifiedAt ? `verified ${formatDate(payment.verifiedAt, timeZone)}` : "waiting for the academic team"}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {row.balance > 0 ? (
                  <div className="rounded-card border border-line p-4">
                    <h3 className="font-semibold text-ink">Already transferred the fee?</h3>
                    <p className="mt-1 mb-3 text-sm text-muted">
                      Record the bank transfer here with its reference and slip. The academic team verifies it, then your seat is
                      confirmed. Bank details are sent with your enrollment confirmation.
                    </p>
                    <PaymentClaimForm enrollmentId={row.id} courseTitle={row.course.title} balance={row.balance} />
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
