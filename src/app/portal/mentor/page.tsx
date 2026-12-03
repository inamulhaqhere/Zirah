import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarDays, ClipboardCheck, Clock3, TriangleAlert, Users, Video } from "lucide-react";
import { PortalPage, Badge, ButtonLink, FigureStrip, ColumnTrend } from "@/components/ui";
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

function SectionHead({
  title,
  href,
  action,
  children,
}: {
  title: string;
  href: string;
  action: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2 className="font-display text-[19px] leading-tight tracking-[-0.01em] text-ink">{title}</h2>
      <div className="flex items-baseline gap-3">
        {children}
        <Link href={href} className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
          {action}
          <ArrowRight className="size-3.5" strokeWidth={2} aria-hidden />
        </Link>
      </div>
    </div>
  );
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
  const queue = [
    { href: "/portal/mentor/grading", label: "Submissions to grade", note: "waiting for your marks", value: data.pendingSubmissions },
    { href: "/portal/mentor/grading", label: "Labs to review", note: "checklist evidence submitted", value: data.pendingLabs },
    { href: "/portal/mentor/alerts", label: "Open student alerts", note: "raised on learners you teach", value: data.openAlerts },
  ].filter((row) => row.value > 0);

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
      <section className="desk-hero overflow-hidden">
        <div className="flex flex-col gap-5 p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-accent uppercase">
              <span className="size-1.5 rounded-full bg-accent" aria-hidden />
              {next ? "Next session" : "Nothing booked"}
            </span>
            {next ? <StatusBadge status={sessionDisplayStatus(next)} /> : null}
          </div>

          {next ? (
            <>
              <div className="flex flex-wrap items-end gap-x-4 gap-y-1">
                <span className="desk-figure text-4xl leading-none text-ink sm:text-5xl">{formatTime(next.startsAt)}</span>
                <span className="pb-1 text-sm text-muted tabular-nums">to {formatTime(next.endsAt)}</span>
                <span className="pb-1 text-sm text-muted">· {dayLabel(next.startsAt, today, tomorrow)}</span>
              </div>
              <div>
                <h2 className="font-display text-xl leading-snug text-ink sm:text-2xl">{next.title}</h2>
                <p className="mt-1 text-sm text-muted">
                  {next.batch.name} · {next.course.title}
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
              {todaySessions.length > 1 ? (
                <p className="border-t border-line pt-4 text-sm text-muted">
                  {todaySessions.length} classes today. The full day is below.
                </p>
              ) : null}
            </>
          ) : (
            <>
              <h2 className="font-display text-xl leading-snug text-ink sm:text-2xl">No session on the calendar</h2>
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
        </div>
      </section>

      <FigureStrip
        className="mt-6"
        items={[
          { label: "Sessions ahead", value: String(active.length), note: "on the calendar" },
          { label: "Learners", value: String(learners), note: "across your batches" },
          {
            label: "To grade",
            value: String(data.pendingSubmissions + data.pendingLabs),
            note: data.pendingSubmissions + data.pendingLabs === 0 ? "queue is clear" : "items waiting",
            attention: data.pendingSubmissions + data.pendingLabs > 0,
          },
          {
            label: "Open alerts",
            value: String(data.openAlerts),
            note: data.openAlerts === 0 ? "nothing raised" : "need a look",
            attention: data.openAlerts > 0,
          },
        ]}
      />

      <section aria-labelledby="week-heading" className="desk-section mt-7">
        <div className="pt-7">
          <SectionHead title="The week ahead" href="/portal/mentor/schedule" action="Full schedule">
            <span className="text-sm text-muted">Sessions per day</span>
          </SectionHead>
          <div className="chart-block mt-4 rounded-card border border-line bg-surface p-4 sm:p-5">
            <ColumnTrend
              label="Sessions in the next seven days"
              points={Array.from({ length: 7 }, (_, offset) => {
                const day = new Date();
                day.setDate(day.getDate() + offset);
                const count = active.filter((session) => new Date(session.startsAt).toDateString() === day.toDateString()).length;
                return { label: day.toLocaleDateString(undefined, { weekday: "short" }), value: count };
              })}
            />
            {active.length === 0 ? <p className="mt-3 text-sm text-muted">No session is booked yet; the week fills as you schedule.</p> : null}
          </div>
        </div>
      </section>

      <section aria-labelledby="needs-you-heading" className="desk-section mt-7">
        <div className="pt-7">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 id="needs-you-heading" className="font-display text-[19px] leading-tight tracking-[-0.01em] text-ink">
              Needs you
            </h2>
            <span className="text-sm text-muted">{queue.length === 0 ? "Nothing is blocking a student" : "Sorted by what blocks a student"}</span>
          </div>
          {queue.length === 0 ? (
            <p className="mt-4 flex items-center gap-2 border-t border-line py-4 text-sm text-muted">
              <ClipboardCheck className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
              Every submission is marked and no learner has an open alert. The next thing that needs you appears here.
            </p>
          ) : (
            <ul className="mt-1 flex flex-col">
              {queue.map((row) => (
                <li key={row.label}>
                  <Link
                    href={row.href}
                    className="desk-lift group flex min-h-14 items-center justify-between gap-3 border-b border-line py-3"
                  >
                    <span className="min-w-0">
                      <span className="block font-medium text-ink group-hover:text-accent">{row.label}</span>
                      <span className="block text-xs text-muted">{row.note}</span>
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="desk-figure rounded-full bg-accent-soft px-2.5 py-0.5 text-sm text-accent">{row.value}</span>
                      <ArrowRight className="size-4 text-ink-300 group-hover:text-accent" strokeWidth={2} aria-hidden />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section aria-labelledby="agenda-heading" className="desk-section">
        <div className="pt-7">
          <SectionHead title="Your agenda" href="/portal/mentor/schedule" action="Full schedule">
            <span className="text-sm text-muted">
              {todaySessions.length > 0
                ? `${todaySessions.length} ${todaySessions.length === 1 ? "class" : "classes"} today`
                : "Nothing left today"}
            </span>
          </SectionHead>
          {active.length === 0 ? (
            <div className="mt-4 flex flex-col items-start gap-2 border-t border-line py-6">
              <p className="flex items-center gap-2 font-medium text-ink">
                <Clock3 className="size-4 shrink-0 text-ink-300" strokeWidth={1.75} aria-hidden />
                The calendar is clear
              </p>
              <p className="max-w-sm text-sm text-muted">Book your first class and it appears here for you and your students.</p>
              <ButtonLink href="/portal/mentor/schedule" size="sm" variant="secondary" className="mt-1">
                Schedule a class
              </ButtonLink>
            </div>
          ) : (
            <ol className="desk-agenda mt-4">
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
                        <span className="h-px flex-1 bg-line" aria-hidden />
                      </div>
                    ) : null}
                    <div className="py-3 pr-1 text-right">
                      <span className={isToday ? "text-xs font-semibold text-ink tabular-nums whitespace-nowrap sm:text-sm" : "text-xs text-muted tabular-nums whitespace-nowrap sm:text-sm"}>
                        {formatTime(session.startsAt)}
                      </span>
                      <span className="block text-[11px] text-muted tabular-nums whitespace-nowrap">{formatTime(session.endsAt)}</span>
                    </div>
                    <div className="relative border-l border-line py-3 pl-4">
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
                            href="/portal/mentor/schedule"
                            className="font-medium text-ink hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
        </div>
      </section>

      <section aria-labelledby="batches-heading" className="desk-section">
        <div className="pt-7">
          <SectionHead title="My batches" href="/portal/mentor/students" action="All students">
            <span className="text-sm text-muted">{data.batches.length} {data.batches.length === 1 ? "batch" : "batches"}</span>
          </SectionHead>
          <div className="mt-4">
            <DataTable
              caption="My batches"
              rows={data.batches}
              rowKey={(b) => b.id}
              empty={{ title: "You are not assigned to a batch yet", description: "An admin assigns you to a batch; its learners appear here." }}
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
          </div>
        </div>
      </section>

      {data.openAlerts > 0 ? (
        <p className="mt-6 flex items-center gap-2 text-xs text-muted">
          <TriangleAlert className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
          Alerts close when the learner&apos;s work improves — follow up from the alerts page.
        </p>
      ) : null}
    </PortalPage>
  );
}
