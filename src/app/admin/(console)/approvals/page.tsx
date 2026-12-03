import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BadgeCheck, ClipboardCheck, Wallet } from "lucide-react";
import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage, Card, CardBody, CardHeader, Badge } from "@/components/ui";
import { PageLoadError } from "@/components/portal";
import { PaymentReview } from "@/components/portal/payment-review";
import { load, loadRaw } from "@/lib/client/server";
import { formatDateTime, formatMoney, personName } from "@/lib/client/format";

export const metadata: Metadata = { title: "Approvals" };

type Payment = {
  id: string; amount: number; currency: string; status: string; providerReference: string; createdAt: string;
  student: { id: string; firstName: string; lastName: string; email: string };
  enrollment: { course: { code: string; title: string }; division: { code: string } };
};
type PaymentResult = { data: Payment[]; total: number };
type Enrollment = {
  id: string; status: string; paymentStatus: string; createdAt: string;
  student: { id: string; firstName: string; lastName: string; email: string };
  course: { code: string; title: string };
  division: { code: string };
};
type CrossRequest = {
  id: string; status: string; createdAt: string;
  student: { firstName: string; lastName: string; email: string };
  course: { code: string; title: string };
  fromDivision: { name: string }; toDivision: { name: string };
};

/** Everything waiting on a decision, in one queue. Each row links to the record that owns the decision. */
export default async function ApprovalsPage() {
  await requireAdminPage("/admin/approvals");
  const [payments, enrollments, cross] = await Promise.all([
    loadRaw<PaymentResult>("/api/admin/payments", { status: "PENDING", pageSize: 12, sort: "created", dir: "asc" }),
    load<Enrollment[]>("/api/enrollments", { status: "PENDING" }),
    load<CrossRequest[]>("/api/enrollments/cross-division", { status: "PENDING" }),
  ]);
  if (!payments.ok) return <PageLoadError title="Approvals" error={payments.error} />;

  const pendingPayments = payments.data.data;
  const pendingEnrollments = enrollments.ok ? enrollments.data : [];
  const pendingCross = cross.ok ? cross.data : [];
  const total = pendingPayments.length + pendingEnrollments.length + pendingCross.length;

  return (
    <PortalPage
      title="Approvals"
      description="Payments, enrolments and division transfers waiting on a decision. Oldest first, so nothing goes stale."
    >
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        {[
          { label: "Payments to verify", value: pendingPayments.length, href: "#payments", icon: Wallet },
          { label: "Enrolments to confirm", value: pendingEnrollments.length, href: "#enrolments", icon: ClipboardCheck },
          { label: "Division transfers", value: pendingCross.length, href: "#transfers", icon: BadgeCheck },
        ].map((item) => (
          <a
            key={item.label}
            href={item.href}
            className="group flex items-center gap-3 rounded-panel border border-line bg-white p-4 transition-colors hover:border-ink-300 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <span className="flex size-10 items-center justify-center rounded-full bg-accent-soft text-accent">
              <item.icon className="size-5" strokeWidth={1.8} aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-medium text-muted">{item.label}</span>
              <span className="block text-xl font-semibold text-ink">{item.value}</span>
            </span>
            <ArrowRight className="size-4 text-muted transition-transform group-hover:translate-x-0.5" aria-hidden />
          </a>
        ))}
      </div>

      <section id="payments" aria-labelledby="approvals-payments" className="mb-6">
        <Card>
          <CardHeader title="Payments to verify" description="Check the real-world reference before verifying. Verifying enrols the student." id="approvals-payments" />
          <CardBody className="p-0">
            {pendingPayments.length === 0 ? (
              <p className="px-4 py-6 text-sm text-muted">Nothing waiting. Every recorded payment has been reviewed.</p>
            ) : (
              <ul className="divide-y divide-line">
                {pendingPayments.map((payment) => (
                  <li key={payment.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">
                        <Link href={`/admin/students/${payment.student.id}`} className="hover:underline">{personName(payment.student)}</Link>
                        <span className="text-muted"> · {payment.enrollment.course.code}</span>
                      </p>
                      <p className="truncate text-xs text-muted">
                        {formatMoney(payment.amount, payment.currency)} · {payment.providerReference || "no reference"} · {formatDateTime(payment.createdAt)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge>Pending</Badge>
                      <PaymentReview paymentId={payment.id} status={payment.status} amount={formatMoney(payment.amount, payment.currency)} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </section>

      <section id="enrolments" aria-labelledby="approvals-enrolments" className="mb-6">
        <Card>
          <CardHeader title="Enrolments to confirm" description="New enrolments that still need a payment confirmation or a batch assignment." id="approvals-enrolments" />
          <CardBody className="p-0">
            {pendingEnrollments.length === 0 ? (
              <p className="px-4 py-6 text-sm text-muted">No enrolment is waiting for confirmation.</p>
            ) : (
              <ul className="divide-y divide-line">
                {pendingEnrollments.map((row) => (
                  <li key={row.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">{personName(row.student)} · {row.course.code}</p>
                      <p className="truncate text-xs text-muted">{row.division.code} · payment {row.paymentStatus.toLowerCase()} · {formatDateTime(row.createdAt)}</p>
                    </div>
                    <Link href="/admin/admissions" className="shrink-0 text-sm font-medium text-accent hover:underline">Open</Link>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </section>

      <section id="transfers" aria-labelledby="approvals-transfers">
        <Card>
          <CardHeader title="Division transfers" description="Cross-division requests that need an academic manager's decision." id="approvals-transfers" />
          <CardBody className="p-0">
            {pendingCross.length === 0 ? (
              <p className="px-4 py-6 text-sm text-muted">No division transfer is open.</p>
            ) : (
              <ul className="divide-y divide-line">
                {pendingCross.map((row) => (
                  <li key={row.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">{personName(row.student)} · {row.course.code}</p>
                      <p className="truncate text-xs text-muted">{row.fromDivision.name} → {row.toDivision.name} · {formatDateTime(row.createdAt)}</p>
                    </div>
                    <Link href="/admin/admissions" className="shrink-0 text-sm font-medium text-accent hover:underline">Review</Link>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </section>

      <p className="mt-4 text-xs text-muted">{total === 0 ? "The queue is clear." : `${total} item${total === 1 ? "" : "s"} waiting across the three queues.`}</p>
    </PortalPage>
  );
}
