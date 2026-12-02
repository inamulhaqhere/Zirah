import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { ArrowRight, BookOpen, ClipboardCheck, TriangleAlert, Users } from "lucide-react";
import Link from "next/link";
import { PortalPage, Badge } from "@/components/ui";
import { DataTable, PageLoadError } from "@/components/portal";
import { load } from "@/lib/client/server";
import { formatMoney, labelize } from "@/lib/client/format";
import { cn } from "@/components/ui/cn";

type Overview = {
  users: { byRole: Record<string, number>; total: number; activeStudents: number };
  courses: { byStatus: Record<string, number>; total: number };
  enrollments: { byStatus: Record<string, number>; total: number; completionRatePct: number | null };
  attendance: { records: number; avgRatio: number | null; byStatus: Record<string, number> } | null;
  openAlerts: { bySeverity: Record<string, number>; total: number };
  pendingGrading: number;
  payments: { status: string; count: number; total: number | null; currency: string }[];
  inquiries: { byStatus: Record<string, number>; open: number };
};

export default async function AdminOverviewPage() {
  await requireAdminPage("/admin");
  const result = await load<Overview>("/api/admin/reports/overview");
  if (!result.ok) return <PageLoadError title="Overview" error={result.error} />;
  const report = result.data;

  const queue = [
    {
      href: "/admin/interventions",
      label: "Open interventions",
      note: report.openAlerts.total > 0 ? `${report.openAlerts.bySeverity.HIGH ?? 0} high severity` : "learners off track",
      value: report.openAlerts.total,
    },
    {
      href: "/admin/approvals",
      label: "Awaiting approval",
      note: "grading, enrolments and alerts in one queue",
      value: report.pendingGrading,
    },
    {
      href: "/admin/inquiries",
      label: "Open enquiries",
      note: "prospects who have not been answered",
      value: report.inquiries.open,
    },
  ].filter((row) => row.value > 0);

  const enrollments = Object.entries(report.enrollments.byStatus).sort((a, b) => b[1] - a[1]);
  const enrollmentMax = Math.max(1, ...enrollments.map(([, count]) => count));
  const recorded = report.payments.reduce((sum, row) => sum + (row.total ?? 0), 0);
  const currency = report.payments[0]?.currency ?? "PKR";

  return (
    <PortalPage
      eyebrow="Admin console"
      title="The academy at a glance"
      description="Live operational picture of the academy, scoped to the divisions you administer."
    >
      <section aria-labelledby="queue-heading" className="desk-hero overflow-hidden">
        <div className="flex flex-col gap-4 p-5 sm:p-7">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 id="queue-heading" className="text-xs font-semibold tracking-[0.14em] text-accent uppercase">
              Needs a decision
            </h2>
            <span className="text-sm text-muted">
              {queue.length === 0 ? "Nothing is waiting on staff" : `${queue.reduce((sum, row) => sum + row.value, 0)} items in the queue`}
            </span>
          </div>
          {queue.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-muted">
              <ClipboardCheck className="size-4 shrink-0 text-accent" strokeWidth={1.75} aria-hidden />
              Every submission is graded, every alert is closed and every enquiry has an answer. New work appears here.
            </p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-3">
              {queue.map((row) => (
                <li key={row.label}>
                  <Link
                    href={row.href}
                    className="desk-lift group flex h-full flex-col justify-between gap-3 rounded-control border border-[var(--desk-band-line)] bg-white/60 p-4"
                  >
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="desk-figure text-3xl leading-none text-ink">{row.value}</span>
                      <ArrowRight className="size-4 text-ink-300 transition-colors group-hover:text-accent" strokeWidth={2} aria-hidden />
                    </span>
                    <span>
                      <span className="block text-sm font-semibold text-ink group-hover:text-accent">{row.label}</span>
                      <span className="block text-xs text-muted">{row.note}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <dl className="mt-6 grid grid-cols-2 gap-y-5 sm:grid-cols-4">
        {[
          { label: "Active students", value: String(report.users.activeStudents), icon: Users },
          { label: "Published courses", value: String(report.courses.byStatus.PUBLISHED ?? 0), icon: BookOpen },
          { label: "Enrolments", value: String(report.enrollments.total), icon: ClipboardCheck },
          {
            label: "Completion",
            value: report.enrollments.completionRatePct == null ? "—" : `${report.enrollments.completionRatePct}%`,
            icon: TriangleAlert,
          },
        ].map((figure, index) => (
          <div
            key={figure.label}
            className={cn("min-w-0 sm:border-l sm:border-line sm:px-5", index === 0 && "sm:border-l-0 sm:pl-0")}
          >
            <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.13em] text-muted">
              <figure.icon className="size-3.5 shrink-0" strokeWidth={2} aria-hidden />
              <span className="truncate">{figure.label}</span>
            </dt>
            <dd className="desk-figure mt-1 text-2xl leading-none text-ink">{figure.value}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="enrolments-heading" className="desk-section mt-7">
        <div className="pt-7">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 id="enrolments-heading" className="font-display text-[19px] leading-tight tracking-[-0.01em] text-ink">
              Enrolments by stage
            </h2>
            <Link href="/admin/students" className="text-sm font-medium text-accent hover:underline">
              Open students
            </Link>
          </div>
          {enrollments.length === 0 ? (
            <p className="mt-4 border-t border-line py-4 text-sm text-muted">No enrolment has been recorded yet.</p>
          ) : (
            <ul className="mt-2">
              {enrollments.map(([status, count]) => (
                <li key={status} className="border-b border-line py-3 last:border-b-0">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-sm font-medium text-ink">{labelize(status)}</span>
                    <span className="desk-figure text-sm text-ink tabular-nums">{count}</span>
                  </div>
                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-ink-100" aria-hidden>
                    <div className="h-full rounded-full bg-accent" style={{ width: `${Math.round((count / enrollmentMax) * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section aria-labelledby="attendance-heading" className="desk-section">
        <div className="pt-7">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 id="attendance-heading" className="font-display text-[19px] leading-tight tracking-[-0.01em] text-ink">
              Attendance
            </h2>
            <span className="text-sm text-muted">
              {report.attendance ? `${report.attendance.records} settled records` : "No attendance settled yet"}
            </span>
          </div>
          {report.attendance ? (
            <div className="mt-4 flex flex-wrap items-end gap-x-8 gap-y-4 border-t border-line pt-4">
              <div>
                <p className="desk-figure text-4xl leading-none text-ink">
                  {report.attendance.avgRatio === null ? "—" : `${Math.round(report.attendance.avgRatio * 100)}%`}
                </p>
                <p className="mt-1 text-sm text-muted">average verified presence</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {Object.entries(report.attendance.byStatus).map(([status, count]) => (
                  <Badge key={status} variant="neutral">
                    {labelize(status)}: {count}
                  </Badge>
                ))}
              </div>
            </div>
          ) : (
            <p className="mt-4 border-t border-line py-4 text-sm text-muted">Attendance appears after a mentor ends a live class.</p>
          )}
        </div>
      </section>

      <section aria-labelledby="payments-heading" className="desk-section">
        <div className="pt-7">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 id="payments-heading" className="font-display text-[19px] leading-tight tracking-[-0.01em] text-ink">
              Recorded payments
            </h2>
            <Link href="/admin/payments" className="text-sm font-medium text-accent hover:underline">
              Open payments
            </Link>
          </div>
          <p className="mt-1 text-sm text-muted">
            {recorded > 0 ? `${formatMoney(recorded, currency)} recorded across ${report.payments.reduce((sum, row) => sum + row.count, 0)} entries. ` : ""}
            Manual records of external payments; no payment gateway is connected.
          </p>
          <div className="mt-4">
            <DataTable
              caption="Recorded payments by status"
              rows={report.payments}
              rowKey={(p) => p.status}
              empty={{ title: "No payments recorded yet", description: "Record a payment from the payments page and it appears here." }}
              columns={[
                { key: "status", header: "Status", cell: (p) => labelize(p.status) },
                { key: "count", header: "Records", cell: (p) => <span className="tabular-nums">{p.count}</span> },
                { key: "total", header: "Total", cell: (p) => <span className="tabular-nums">{formatMoney(p.total ?? 0, p.currency)}</span> },
              ]}
            />
          </div>
        </div>
      </section>
    </PortalPage>
  );
}
