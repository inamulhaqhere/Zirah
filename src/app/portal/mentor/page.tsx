import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarDays, ClipboardCheck, Clock3, TriangleAlert, Users, Video } from "lucide-react";
import { PortalPage, Card, CardBody, CardHeader, Badge, ButtonLink } from "@/components/ui";
import { DataTable, PageLoadError, StatusBadge } from "@/components/portal";
import { load } from "@/lib/client/server";
import { formatDate, formatTime } from "@/lib/client/format";
import { sessionDisplayStatus } from "@/lib/client/session-status";

export const metadata: Metadata = { title: "Overview" };

type Session = {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string;
  status: string;
  meetingUrl?: string | null;
  batch: { id: string; name: string };
  course: { id: string; title: string };
};
type Overview = {
  batches: { id: string; name: string; code: string; status: string; course: { title: string; code: string }; _count: { enrollments: number }; myRole: string }[];
  upcomingSessions: Session[];
  pendingSubmissions: number;
  pendingLabs: number;
  openAlerts: number;
};

const DAY_MS = 86_400_000;

/** "Today", "Tomorrow" or a weekday — the label a mentor scans for first. */
function dayLabel(value: string, today: string, tomorrow: string): string {
  const key = value.slice(0, 10);
  if (key === today) return "Today";
  if (key === tomorrow) return "Tomorrow";
  return formatDate(value);
}

function shortDate(offsetDays = 0): string {
  return new Date(Date.now() + offsetDays * DAY_MS).toISOString().slice(0, 10);
}

export default async function MentorOverviewPage() {
  const result = await load<Overview>("/api/mentor/overview");
  if (!result.ok) return <PageLoadError title="Mentor overview" error={result.error} />;
  const data = result.data;
  const active = data.upcomingSessions.filter((s) => s.status !== "CANCELLED");
  const next = active[0];
  const today = shortDate();
  const tomorrow = shortDate(1);
  const todaySessions = active.filter((s) => s.startsAt.slice(0, 10) === today);
  const learners = data.batches.reduce((sum, batch) => sum + batch._count.enrollments, 0);

  return (
    <PortalPage
      eyebrow="Mentor desk"
      title="Your day, in the order it happens"
      description="Sessions, attendance and mentee notes in one calm column. Open a name to read the full record before you walk into the room."
      actions={
        <ButtonLink href={todaySessions[0] ? `/portal/mentor/attendance?session=${todaySessions[0].id}` : "/portal/mentor/attendance"} variant="accent" leftIcon={<ClipboardCheck />}>
          Open today&rsquo;s roster
        </ButtonLink>
      }
    >
      <div className="mb-6 grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card className="overflow-hidden border-ink/10">
          <CardBody className="flex h-full flex-col gap-5 p-5 sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-accent uppercase">
                <span className="size-1.5 rounded-full bg-accent" aria-hidden />
                {next ? "Next session" : "Nothing booked"}
              </span>
              {next ? <StatusBadge status={sessionDisplayStatus(next)} /> : null}
            </div>

            {next ? (
              <>
                <div className="flex items-end gap-4">
                  <span className="font-display text-4xl leading-none tracking-tight text-text tabular-nums sm:text-5xl">
                    {formatTime(next.startsAt)}
                  </span>
                  <span className="pb-1 text-sm text-muted tabular-nums">to {formatTime(next.endsAt)}</span>
                </div>
                <div>
                  <h2 className="font-display text-xl leading-snug text-text sm:text-2xl">{next.title}</h2>
                  <p className="mt-1 text-sm text-muted">
                    {next.batch.name} · {next.course.title} · {dayLabel(next.startsAt, today, tomorrow)}
                  </p>
                </div>
                <div className="mt-auto flex flex-wrap gap-2">
                  {next.status === "LIVE" || next.meetingUrl ? (
                    <ButtonLink href={next.meetingUrl || `/portal/mentor/schedule`} variant="accent" size="sm" leftIcon={<Video />}>
                      {sessionDisplayStatus(next) === "LIVE" ? "Rejoin the room" : "Open the room"}
                    </ButtonLink>
                  ) : null}
                  <ButtonLink href="/portal/mentor/students" variant="secondary" size="sm" leftIcon={<Users />}>
                    Open the roster
                  </ButtonLink>
                </div>
              </>
            ) : (
              <>
                <h2 className="font-display text-xl leading-snug text-text sm:text-2xl">No session on the calendar</h2>
                <p className="max-w-prose text-sm text-muted">
                  Nothing is booked across your batches. When your next class needs a slot you can add it yourself — pick the
                  batch, the day and the time, and it lands in every enrolled student&apos;s schedule.
                </p>
                <div className="mt-auto">
                  <ButtonLink href="/portal/mentor/schedule" variant="accent" size="sm" leftIcon={<CalendarDays />}>
                    Schedule a class
                  </ButtonLink>
                </div>
              </>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Needs you" description="Sorted by what blocks a student." />
          <CardBody>
            <ul className="flex flex-col">
              {[
                { href: "/portal/mentor/grading", label: "Submissions to grade", value: data.pendingSubmissions },
                { href: "/portal/mentor/grading", label: "Labs to review", value: data.pendingLabs },
                { href: "/portal/mentor/alerts", label: "Open student alerts", value: data.openAlerts },
                { href: "/portal/mentor/attendance", label: "Attendance to verify", value: 0, optional: true },
              ]
                .filter((row) => !row.optional || row.value > 0)
                .map((row) => (
                  <li key={row.label}>
                    <Link
                      href={row.href}
                      className="-mx-2 flex min-h-11 items-center justify-between gap-3 rounded-control px-2 transition-colors hover:bg-ink-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      <span className="flex items-center gap-2 text-sm text-text">
                        {row.label}
                        <ArrowRight className="size-3.5 text-muted" aria-hidden />
                      </span>
                      <span
                        className={
                          row.value > 0
                            ? "rounded-full bg-accent-soft px-2 py-0.5 text-sm font-semibold text-accent tabular-nums"
                            : "text-sm text-muted tabular-nums"
                        }
                      >
                        {row.value}
                      </span>
                    </Link>
                  </li>
                ))}
            </ul>
          </CardBody>
        </Card>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat icon={CalendarDays} label="Sessions ahead" value={active.length} />
        <Stat icon={Users} label="Learners in my batches" value={learners} />
        <Stat icon={ClipboardCheck} label="Submissions to grade" value={data.pendingSubmissions} />
        <Stat icon={TriangleAlert} label="Open alerts" value={data.openAlerts} tone="danger" />
      </div>

      <Card className="mb-6">
        <CardHeader
          title="Your agenda"
          description={
            todaySessions.length > 0
              ? `${todaySessions.length} ${todaySessions.length === 1 ? "class" : "classes"} today, then the rest of the week.`
              : "Nothing left today — here is what is coming."
          }
          actions={
            <Link href="/portal/mentor/schedule" className="text-sm font-semibold text-accent hover:underline">
              Full schedule
            </Link>
          }
        />
        <CardBody>
          {active.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <Clock3 className="size-6 text-muted" strokeWidth={1.75} aria-hidden />
              <p className="font-semibold text-text">The calendar is clear</p>
              <p className="max-w-sm text-sm text-muted">Book your first class and it appears here for you and your students.</p>
              <ButtonLink href="/portal/mentor/schedule" size="sm" variant="accent" className="mt-2">
                Schedule a class
              </ButtonLink>
            </div>
          ) : (
            <ol className="desk-agenda">
              {active.slice(0, 8).map((session, index) => {
                const isToday = session.startsAt.slice(0, 10) === today;
                const showDay = index === 0 || active[index - 1].startsAt.slice(0, 10) !== session.startsAt.slice(0, 10);
                return (
                  <li key={session.id} className="contents">
                    {showDay ? (
                      <div className="col-span-2 flex items-center gap-3 pt-1 pb-2 first:pt-0">
                        <span className="text-xs font-semibold tracking-[0.12em] text-muted uppercase">
                          {dayLabel(session.startsAt, today, tomorrow)}
                        </span>
                        <span className="h-px flex-1 bg-ink-200" aria-hidden />
                      </div>
                    ) : null}
                    <div className="py-3 pr-1 text-right">
                      <span className={isToday ? "text-xs font-semibold text-text tabular-nums whitespace-nowrap sm:text-sm" : "text-xs text-muted tabular-nums whitespace-nowrap sm:text-sm"}>
                        {formatTime(session.startsAt)}
                      </span>
                      <span className="block text-[11px] text-muted tabular-nums whitespace-nowrap">{formatTime(session.endsAt)}</span>
                    </div>
                    <div className="relative border-l border-ink-200 py-3 pl-4">
                      <span
                        aria-hidden
                        className={
                          isToday
                            ? "absolute -left-[4.5px] top-5 size-2 rounded-full bg-accent ring-4 ring-accent-soft"
                            : "absolute -left-[4.5px] top-5 size-2 rounded-full bg-ink-300"
                        }
                      />
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            href={`/portal/mentor/schedule`}
                            className="font-medium text-text hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                          >
                            {session.title}
                          </Link>
                          <p className="text-sm text-muted sm:truncate">
                            {session.batch.name} · {session.course.title}
                          </p>
                        </div>
                        <StatusBadge status={sessionDisplayStatus(session)} className="shrink-0" />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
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
              {
                key: "name",
                header: "Batch",
                cell: (b) => (
                  <Link href={`/portal/mentor/students?batch=${b.id}`} className="font-medium text-ink hover:text-accent hover:underline">
                    {b.name}
                    <span className="block text-xs font-normal text-muted">{b.code}</span>
                  </Link>
                ),
              },
              { key: "course", header: "Course", cell: (b) => b.course.title },
              { key: "students", header: "Students", cell: (b) => <span className="tabular-nums">{b._count.enrollments}</span> },
              { key: "role", header: "Role", cell: (b) => <Badge variant="neutral">{b.myRole}</Badge> },
              {
                key: "status",
                header: "Status",
                cell: (b) => <Badge variant={b.status === "ACTIVE" ? "green" : "neutral"}>{b.status}</Badge>,
              },
            ]}
          />
        </CardBody>
      </Card>
    </PortalPage>
  );
}

function Stat({ icon: Icon, label, value, tone }: { icon: typeof Users; label: string; value: number; tone?: "danger" }) {
  return (
    <Card>
      <CardBody className="flex items-center gap-4">
        <span
          className={
            tone === "danger"
              ? "flex size-11 items-center justify-center rounded-full bg-rose-50 text-rose-600"
              : "flex size-11 items-center justify-center rounded-full bg-accent-soft text-accent"
          }
        >
          <Icon className="size-5" aria-hidden />
        </span>
        <span className="flex flex-col">
          <span className="text-2xl font-semibold text-ink tabular-nums">{value}</span>
          <span className="text-sm text-muted">{label}</span>
        </span>
      </CardBody>
    </Card>
  );
}
