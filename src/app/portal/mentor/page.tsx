import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, ClipboardCheck, FlaskConical, TriangleAlert, Users } from "lucide-react";
import { PortalPage, Card, CardBody, CardHeader, Badge } from "@/components/ui";
import { DataTable, StatusBadge, type Column } from "@/components/portal";
import { apiGet } from "@/lib/client/server";
import { formatDate, formatTime } from "@/lib/client/format";

export const metadata: Metadata = { title: "Overview" };

type Session = { id: string; title: string; startsAt: string; endsAt: string; status: string; batch: { id: string; name: string }; course: { id: string; title: string } };
type Overview = {
  batches: { id: string; name: string; code: string; status: string; course: { title: string; code: string }; _count: { enrollments: number }; myRole: string }[];
  upcomingSessions: Session[];
  pendingSubmissions: number;
  pendingLabs: number;
  openAlerts: number;
};

export default async function MentorOverviewPage() {
  const data = await apiGet<Overview>("/api/mentor/overview");
  const next = data.upcomingSessions.find((s) => s.status !== "CANCELLED");
  return (
    <PortalPage title="Mentor overview" description="Your batches, today's teaching and what needs attention.">
      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <Card className="animate-rise lg:col-span-2">
          <CardBody>
            <p className="text-xs font-semibold tracking-[0.14em] text-accent uppercase">Next class</p>
            {next ? (
              <>
                <h2 className="mt-3 font-display text-2xl leading-tight text-text">{next.title}</h2>
                <p className="mt-2 text-sm text-muted">
                  {next.batch.name} · {next.course.title}
                </p>
                <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-text">
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <CalendarDays aria-hidden className="size-4 text-muted" strokeWidth={1.75} />
                    {formatDate(next.startsAt)}
                  </span>
                  <span className="tabular-nums text-muted">
                    {formatTime(next.startsAt)}–{formatTime(next.endsAt)}
                  </span>
                  <StatusBadge status={next.status} />
                </p>
                <p className="mt-4 text-sm text-muted">
                  Attendance settles automatically from verified presence, so there is nothing to mark by hand unless an
                  exception is documented.
                </p>
              </>
            ) : (
              <>
                <h2 className="mt-3 font-display text-2xl leading-tight text-text">No class scheduled</h2>
                <p className="mt-2 text-sm text-muted">
                  Nothing on the calendar across your batches. Batch schedules are set by the academic office.
                </p>
              </>
            )}
          </CardBody>
        </Card>

        <Card className="animate-rise stagger-1">
          <CardHeader title="Needs attention" description="Sorted by what blocks a student." />
          <CardBody>
            <ul className="flex flex-col gap-1 text-sm">
              {[
                { href: "/portal/mentor/grading", label: "Submissions to grade", value: data.pendingSubmissions },
                { href: "/portal/mentor/library", label: "Labs to review", value: data.pendingLabs },
                { href: "/portal/mentor/alerts", label: "Open student alerts", value: data.openAlerts },
              ].map((row) => (
                <li key={row.label}>
                  <Link
                    href={row.href}
                    className="flex min-h-11 items-center justify-between gap-3 rounded-control px-2 -mx-2 transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <span className="text-text">{row.label}</span>
                    <span className={row.value > 0 ? "font-semibold tabular-nums text-accent" : "tabular-nums text-muted"}>
                      {row.value}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={Users} label="My batches" value={data.batches.length} />
        <Stat icon={ClipboardCheck} label="Submissions to grade" value={data.pendingSubmissions} />
        <Stat icon={FlaskConical} label="Labs to review" value={data.pendingLabs} />
        <Stat icon={TriangleAlert} label="Open alerts" value={data.openAlerts} tone="danger" />
      </div>

      <Card className="mb-6">
        <CardHeader title="Upcoming sessions" description="Next classes across your batches." />
        <CardBody>
          <DataTable<Session>
            caption="Upcoming sessions"
            rows={data.upcomingSessions}
            rowKey={(s) => s.id}
            empty={{ icon: CalendarDays, title: "No sessions scheduled" }}
            columns={sessionColumns}
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="My batches" description="Courses you teach and how many students are enrolled." />
        <CardBody>
          <DataTable
            caption="My batches"
            rows={data.batches}
            rowKey={(b) => b.id}
            empty={{ title: "You are not assigned to a batch yet" }}
            columns={[
              { key: "name", header: "Batch", cell: (b) => <span className="font-medium text-ink">{b.name}<span className="block text-xs font-normal text-muted">{b.code}</span></span> },
              { key: "course", header: "Course", cell: (b) => b.course.title },
              { key: "students", header: "Students", cell: (b) => b._count.enrollments },
              { key: "role", header: "Role", cell: (b) => <Badge variant="neutral">{b.myRole}</Badge> },
              { key: "status", header: "Status", cell: (b) => <Badge variant={b.status === "ACTIVE" ? "green" : "neutral"}>{b.status}</Badge> },
            ]}
          />
        </CardBody>
      </Card>
    </PortalPage>
  );
}

const sessionColumns: Column<Session>[] = [
  { key: "when", header: "When", cell: (s) => <span className="font-medium text-ink">{formatDate(s.startsAt)}<span className="block text-xs font-normal text-muted">{formatTime(s.startsAt)}–{formatTime(s.endsAt)}</span></span> },
  { key: "class", header: "Class", cell: (s) => s.title },
  { key: "batch", header: "Batch", hideOnMobile: true, cell: (s) => s.batch.name },
  { key: "status", header: "Status", cell: (s) => <StatusBadge status={s.status} /> },
];

function Stat({ icon: Icon, label, value, tone }: { icon: typeof Users; label: string; value: number; tone?: "danger" }) {
  return (
    <Card>
      <CardBody className="flex items-center gap-4">
        <span className={tone === "danger" ? "flex size-11 items-center justify-center rounded-full bg-rose-50 text-rose-600" : "flex size-11 items-center justify-center rounded-full bg-mist text-brand"}>
          <Icon className="size-5" aria-hidden />
        </span>
        <span className="flex flex-col">
          <span className="text-2xl font-semibold text-ink">{value}</span>
          <span className="text-sm text-muted">{label}</span>
        </span>
      </CardBody>
    </Card>
  );
}
