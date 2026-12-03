import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage, Alert, StatCard } from "@/components/ui";
import { admissionsFunnel } from "@/lib/services/admissions";

function percent(value: number | null): string {
  return value === null ? "—" : `${value}%`;
}

/**
 * The funnel report reads only server-recorded events: Application rows (started, submitted) and
 * ApplicationEvent rows (decisions, conversions). Nothing here depends on a client ping, so a
 * blocked browser or an ad blocker cannot inflate or deflate a stage.
 */
export default async function ApplicationFunnelPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await requireAdminPage("/admin/applications/funnel");
  const { days: daysParam } = await searchParams;
  const days = Number(daysParam) === 90 ? 90 : 30;

  let funnel;
  try {
    funnel = await admissionsFunnel(days);
  } catch (error) {
    return (
      <PortalPage title="Admissions funnel">
        <Alert variant="danger" title="The funnel could not be built">
          {error instanceof Error ? error.message : "Unknown database error."}
        </Alert>
      </PortalPage>
    );
  }

  const max = Math.max(1, ...funnel.stages.map((s) => s.count));

  return (
    <PortalPage
      title="Admissions funnel"
      description={`Last ${days} days · started → submitted → reviewed → admitted`}
      actions={
        <Link href="/admin/applications" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-accent">
          <ArrowLeft className="size-4" aria-hidden /> Queue
        </Link>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {funnel.stages.map((stage, index) => (
          <StatCard
            key={stage.key}
            label={stage.label}
            value={stage.count}
            hint={
              index === 0
                ? "All applicants who saved a draft"
                : `${percent(stage.rate)} of ${funnel.stages[index - 1].label.toLowerCase()}`
            }
          />
        ))}
      </div>

      <section className="mt-8 rounded-card border border-border bg-surface p-5" aria-labelledby="funnel-bars">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="funnel-bars" className="font-display text-lg text-text">Where people stop</h2>
          <p className="text-xs text-subtle">Each bar is drawn against the largest stage, not the first.</p>
        </div>
        <ol className="mt-6 space-y-4">
          {funnel.stages.map((stage) => (
            <li key={stage.key}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium text-text">{stage.label}</span>
                <span className="tabular-nums text-muted">
                  {stage.count.toLocaleString("en-US")} <span className="text-subtle">· {percent(stage.rate)}</span>
                </span>
              </div>
              <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-mist" role="presentation">
                <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${Math.round((stage.count / max) * 100)}%` }} />
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-5 text-xs leading-relaxed text-subtle">
          A healthy pipeline drops most between <strong className="text-text">Started</strong> and{" "}
          <strong className="text-text">Submitted</strong>. If the drop is above 60%, shorten step 1 or add the email reminder;
          if decisions stall, the queue is the bottleneck, not the form.
        </p>
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="rounded-card border border-border bg-surface p-5" aria-labelledby="decisions">
          <h2 id="decisions" className="font-display text-lg text-text">Decisions</h2>
          <dl className="mt-4 divide-y divide-border text-sm">
            {[
              ["Awaiting a decision", funnel.decisions.pending],
              ["Admitted", funnel.decisions.admitted],
              ["Waitlisted", funnel.decisions.waitlisted],
              ["Declined", funnel.decisions.declined],
            ].map(([label, value]) => (
              <div key={label} className="flex items-baseline justify-between gap-3 py-2.5">
                <dt className="text-muted">{label}</dt>
                <dd className="font-display text-xl tabular-nums text-text">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="rounded-card border border-border bg-surface p-5" aria-labelledby="weekly">
          <h2 id="weekly" className="font-display text-lg text-text">Week by week</h2>
          {funnel.weekly.length === 0 ? (
            <p className="mt-4 text-sm text-muted">No applications in this window yet. Share /apply to start the funnel.</p>
          ) : (
            <table className="mt-4 w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-subtle">
                  <th scope="col" className="pb-2 font-medium">Week of</th>
                  <th scope="col" className="pb-2 text-right font-medium">Started</th>
                  <th scope="col" className="pb-2 text-right font-medium">Submitted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {funnel.weekly.map((week) => (
                  <tr key={week.week}>
                    <td className="py-2 tabular-nums text-muted">{week.week}</td>
                    <td className="py-2 text-right tabular-nums text-text">{week.started}</td>
                    <td className="py-2 text-right tabular-nums text-text">{week.submitted}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      <p className="mt-6 text-xs text-subtle">
        <Link href={`/admin/applications/funnel?days=${days === 30 ? 90 : 30}`} className="text-accent underline-offset-4 hover:underline">
          Show the last {days === 30 ? 90 : 30} days
        </Link>{" "}
        <ArrowRight className="inline size-3" aria-hidden />
      </p>
    </PortalPage>
  );
}
