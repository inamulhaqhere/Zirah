import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CircleDollarSign, CreditCard, RotateCcw, TriangleAlert } from "lucide-react";
import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage, Alert, StatCard, Progress } from "@/components/ui";
import { financeOverview } from "@/lib/services/finance";

export const metadata: Metadata = { title: "Finance" };

const RANGES = [30, 90, 365] as const;

function fmt(amount: number, currency: string): string {
  return `${currency} ${amount.toLocaleString("en-PK", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await requireAdminPage("/admin/finance");
  const params = await searchParams;
  const days = RANGES.includes(Number(params.days) as (typeof RANGES)[number]) ? Number(params.days) : 90;

  let overview;
  try {
    overview = await financeOverview(days);
  } catch (error) {
    return (
      <PortalPage title="Finance">
        <Alert variant="danger" title="The finance view could not be built">
          {error instanceof Error ? error.message : "Unknown database error."}
        </Alert>
      </PortalPage>
    );
  }

  const currency = overview.currency;
  const maxMonth = Math.max(1, ...overview.months.map((month) => month.collected));
  const online = overview.online;

  return (
    <PortalPage
      title="Finance"
      description={`Collected, outstanding and refunds for the last ${days} days, straight from payment records.`}
      actions={
        <Link href="/admin/payments" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-accent">
          Review payments <ArrowRight className="size-4" aria-hidden />
        </Link>
      }
    >
      <div className="flex flex-wrap gap-2">
        {RANGES.map((range) => (
          <Link
            key={range}
            href={`/admin/finance?days=${range}`}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${
              range === days ? "border-accent bg-accent text-accent-fg" : "border-line text-muted hover:border-accent/40 hover:text-accent"
            }`}
          >
            {range} days
          </Link>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Collected" value={fmt(overview.collected.amount, currency)} hint={`${overview.collected.count} verified payments`} icon={CircleDollarSign} />
        <StatCard label="Outstanding" value={fmt(overview.outstanding.amount, currency)} hint={`${overview.outstanding.count} enrollments still owing`} icon={TriangleAlert} />
        <StatCard label="Refunded" value={fmt(overview.refunded.amount, currency)} hint={`${overview.refunded.count} refunds in this window`} icon={RotateCcw} />
        <StatCard label="Online checkout" value={`${online.conversion}%`} hint={`${online.completed} of ${online.created} sessions paid`} icon={CreditCard} />
      </div>

      <section className="rounded-card border border-line bg-surface p-5">
        <h2 className="font-display text-lg font-semibold text-ink">Collected by month</h2>
        <p className="mb-4 text-sm text-muted">Six months, verified payments only.</p>
        <ul className="space-y-3">
          {overview.months.map((month) => (
            <li key={month.key} className="grid grid-cols-[3.5rem_1fr_auto] items-center gap-3 text-sm">
              <span className="text-muted">{month.label}</span>
              <Progress value={(month.collected / maxMonth) * 100} label={`${month.label}: ${fmt(month.collected, currency)}`} />
              <span className="text-right font-medium tabular-nums text-ink">{fmt(month.collected, currency)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-card border border-line bg-surface">
        <div className="border-b border-line px-5 py-4">
          <h2 className="font-display text-lg font-semibold text-ink">By course</h2>
          <p className="text-sm text-muted">Collected in the selected window; outstanding is the live balance of every open enrollment.</p>
        </div>
        {overview.byCourse.length === 0 ? (
          <p className="px-5 py-6 text-sm text-muted">No payments recorded in this window.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
                  <th className="px-5 py-3 font-medium">Course</th>
                  <th className="px-5 py-3 text-right font-medium">Collected</th>
                  <th className="px-5 py-3 text-right font-medium">Outstanding</th>
                  <th className="px-5 py-3 text-right font-medium">Refunded</th>
                  <th className="px-5 py-3 text-right font-medium">Students owing</th>
                </tr>
              </thead>
              <tbody>
                {overview.byCourse.map((row) => (
                  <tr key={row.courseId} className="border-b border-line/60 last:border-0">
                    <td className="px-5 py-3 font-medium text-ink">{row.title}</td>
                    <td className="px-5 py-3 text-right tabular-nums text-ink">{fmt(row.collected, currency)}</td>
                    <td className="px-5 py-3 text-right tabular-nums text-muted">{fmt(row.pending, currency)}</td>
                    <td className="px-5 py-3 text-right tabular-nums text-muted">{fmt(row.refunded, currency)}</td>
                    <td className="px-5 py-3 text-right tabular-nums text-muted">{row.students}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-card border border-line bg-surface p-5">
        <h2 className="font-display text-lg font-semibold text-ink">Online checkout</h2>
        <p className="mb-3 text-sm text-muted">
          {online.created === 0
            ? "No hosted checkouts opened in this window. The manual transfer flow is unaffected."
            : `${online.completed} completed, ${online.expired} expired, ${online.created - online.completed - online.expired} still open — ${fmt(online.settled, currency)} settled without staff review.`}
        </p>
        {overview.failed.count > 0 && (
          <Alert variant="warning" title="Failed or mismatched payments">
            {overview.failed.count} deliveries reported {fmt(overview.failed.amount, currency)} and were not applied. Check the payment audit log.
          </Alert>
        )}
      </section>
    </PortalPage>
  );
}
