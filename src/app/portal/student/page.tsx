import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, CalendarDays, CircleCheck, ClipboardList, Megaphone, TriangleAlert } from "lucide-react";
import { ButtonLink, EmptyState, PortalPage, Progress } from "@/components/ui";
import { Deferred, LoadError } from "@/components/portal";
import { AttendanceHeatmap } from "@/components/portal/student/attendance-heatmap";
import { NextClassHero } from "@/components/portal/student/next-class";
import { WeekBoard } from "@/components/portal/student/week-board";
import { dateAttributes, formatDateTime, formatPercent, labelize } from "@/lib/client/format";
import { load, sessionUser } from "@/lib/client/server";
import {
  courseLabel,
  isLiveEnrollment,
  list,
  num,
  type AlertItem,
  type AttendanceRow,
  type EnrollmentLike,
  type MilestoneProgress,
  type SessionItem,
  type StudentOverview,
} from "@/lib/client/student";
import { statusTone } from "@/components/portal/status-badge";
import { cn } from "@/components/ui/cn";

export const metadata: Metadata = { title: "Overview" };

export default function StudentOverviewPage() {
  return (
    <Deferred>
      <Overview />
    </Deferred>
  );
}

// The session and the API are read inside the Suspense boundary set by `Deferred`.
async function Overview() {
  const user = await sessionUser();
  const [result, attendance] = await Promise.all([
    load<StudentOverview>("/api/student/overview"),
    load<unknown[]>("/api/student/attendance"),
  ]);
  const firstName = user?.firstName?.trim();

  return (
    <PortalPage
      title={firstName ? `Good to see you, ${firstName}` : "Good to see you"}
      description="Your week, your courses and what needs you next."
    >
      {result.ok ? (
        <OverviewContent
          data={result.data}
          attendanceRows={attendance.ok ? list<AttendanceRow>(attendance.data) : []}
          timeZone={user?.timezone ?? null}
        />
      ) : (
        <LoadError error={result.error} />
      )}
    </PortalPage>
  );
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

/** One flat reading of the student's standing — no four equal boxes. */
function StandingStrip({ active, attendanceRate, pending, alerts }: { active: number; attendanceRate: unknown; pending: number; alerts: number }) {
  const attendance = attendanceRate == null ? null : formatPercent(attendanceRate as number | string);
  const figures: Array<{ label: string; value: string; note: string; tone?: "warn" | "quiet" }> = [
    { label: "Active courses", value: String(active), note: active === 1 ? "programme running" : "programmes running" },
    {
      label: "Attendance",
      value: attendance ?? "Not marked",
      note: attendance ? "across your classes" : "first class not marked yet",
      tone: attendance ? undefined : "quiet",
    },
    {
      label: "To do",
      value: String(pending),
      note: pending === 0 ? "nothing pending" : pending === 1 ? "assignment due" : "assignments due",
      tone: pending > 0 ? "warn" : undefined,
    },
    { label: "Open alerts", value: String(alerts), note: alerts === 0 ? "nothing raised" : "from your mentors", tone: alerts > 0 ? "warn" : undefined },
  ];

  return (
    <dl className="grid grid-cols-2 gap-y-5 sm:grid-cols-4">
      {figures.map((figure, index) => (
        <div key={figure.label} className={cn("min-w-0 sm:border-l sm:border-line sm:px-5", index === 0 && "sm:border-l-0 sm:pl-0")}>
          <dt className="text-[11px] font-semibold uppercase tracking-[0.13em] text-muted">{figure.label}</dt>
          <dd className="mt-1">
            <span
              className={cn(
                "desk-figure block text-[22px] leading-tight",
                figure.tone === "warn" ? "text-ink" : figure.tone === "quiet" ? "text-[15px] font-normal text-muted" : "text-ink"
              )}
            >
              {figure.value}
            </span>
            <span className="block text-xs text-muted">{figure.note}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** A new student sees the way in, not four zeros. */
function StartHere({ alerts }: { alerts: number }) {
  const steps = [
    { title: "Choose your programme", body: "Compare the tracks and enroll in the one that fits your goal.", href: "/portal/student/discover", cta: "Browse programmes" },
    { title: "Attend your first class", body: "Your mentor schedules the batch; the session lands in this week's grid.", href: "/portal/student/schedule", cta: "Open schedule" },
    { title: "Submit your first assignment", body: "Work is graded with written feedback, and counts toward your certificate.", href: "/portal/student/assignments", cta: "See assignments" },
  ];

  return (
    <div className="flex flex-col">
      {steps.map((step, index) => (
        <div
          key={step.title}
          className={cn(
            "grid gap-x-4 gap-y-2 py-5 sm:grid-cols-[2.5rem_1fr_auto] sm:items-center",
            index > 0 && "border-t border-line",
            index === 0 && "pt-0",
            index === steps.length - 1 && "pb-0"
          )}
        >
          <span className="desk-figure flex size-9 items-center justify-center rounded-control border border-line bg-white text-sm text-ink">{index + 1}</span>
          <div className="min-w-0">
            <p className="font-medium text-ink">{step.title}</p>
            <p className="mt-0.5 text-sm text-muted">{step.body}</p>
          </div>
          <Link href={step.href} className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
            {step.cta}
            <ArrowRight className="size-3.5" strokeWidth={2} aria-hidden />
          </Link>
        </div>
      ))}
      {alerts > 0 && (
        <p className="mt-4 border-t border-line pt-4 text-sm text-muted">
          {alerts === 1 ? "One alert is waiting" : `${alerts} alerts are waiting`} in{" "}
          <Link href="/portal/student/feedback" className="font-medium text-accent hover:underline">
            feedback
          </Link>
          .
        </p>
      )}
    </div>
  );
}

function OverviewContent({
  data,
  attendanceRows = [],
  timeZone,
}: {
  data: StudentOverview;
  attendanceRows?: AttendanceRow[];
  timeZone: string | null;
}) {
  const now = new Date().toISOString();
  const enrollments = list<EnrollmentLike>(data.enrollments);
  const active = enrollments.filter(isLiveEnrollment);
  const sessions = list<SessionItem>(data.upcomingSessions);
  const alerts = list<AlertItem>(data.alerts);
  const milestones = list<MilestoneProgress>(data.milestones);
  const pending = num(data.pendingAssignments);
  const current = [...active].sort((a, b) => num(b.progressPct) - num(a.progressPct))[0];
  const progress = current ? num(current.progressPct) : 0;
  const next = sessions[0];

  return (
    <div className="flex flex-col gap-9">
      {next ? <NextClassHero session={next} timeZone={timeZone} /> : null}

      <section aria-labelledby="standing-heading" className="animate-rise stagger-1">
        <h2 id="standing-heading" className="sr-only">
          Where you stand
        </h2>
        <StandingStrip active={active.length} attendanceRate={data.attendanceRate} pending={pending} alerts={alerts.length} />
      </section>

      {active.length === 0 ? (
        <section aria-labelledby="start-heading" className="desk-section pt-7">
          <h2 id="start-heading" className="font-display text-[19px] leading-tight tracking-[-0.01em] text-ink">
            Start here
          </h2>
          <p className="mb-5 mt-1 text-sm text-muted">Three steps from your first click to your first graded piece of work.</p>
          <StartHere alerts={alerts.length} />
        </section>
      ) : (
        <section aria-labelledby="continue-heading" className="desk-section animate-rise stagger-2">
          <div className="flex flex-col gap-4 pt-7 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent" id="continue-heading">
                Continue learning
              </p>
              <h2 className="mt-1.5 font-display text-2xl leading-tight tracking-[-0.015em] text-ink">{current ? courseLabel(current) : "Your courses"}</h2>
              <p className="mt-1 text-sm text-muted">
                {progress > 0 ? `${Math.round(progress)}% complete` : "Not started yet"}
                {active.length > 1 ? ` · ${active.length} active programmes` : ""}
              </p>
            </div>
            <ButtonLink
              href={current?.courseId ? `/portal/student/courses/${current.courseId}` : "/portal/student/courses"}
              variant="accent"
              rightIcon={<ArrowRight />}
            >
              {current ? "Resume course" : "Open my courses"}
            </ButtonLink>
          </div>
          {current && (
            <div className="mt-5 max-w-md">
              <Progress value={progress} />
            </div>
          )}
        </section>
      )}

      <section aria-labelledby="week-heading" className="desk-section animate-rise stagger-3">
        <div className="pt-7">
          <SectionHead title="This week" href="/portal/student/schedule" action="Schedule" />
          <p className="mb-5 mt-1 text-sm text-muted">Every class in the week, including the days you are free.</p>
          <WeekBoard sessions={sessions} timeZone={timeZone} now={now} />
        </div>
      </section>

      <section aria-labelledby="alerts-heading" className="desk-section animate-rise stagger-4">
        <div className="pt-7">
          <SectionHead title="Improvement alerts" href="/portal/student/feedback" action="Feedback" />
          {alerts.length === 0 ? (
            <p className="mt-3 flex items-center gap-2 text-sm text-muted">
              <CircleCheck className="size-4 shrink-0 text-success-600" strokeWidth={1.75} aria-hidden />
              Nothing raised by your mentors right now.
            </p>
          ) : (
            <ul className="mt-3 flex flex-col">
              {alerts.map((alert, index) => (
                <li
                  key={alert.id ?? index}
                  className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 py-3", index > 0 && "border-t border-line")}
                >
                  <span className={cn("size-1.5 shrink-0 rounded-full", alert.severity === "HIGH" || alert.severity === "CRITICAL" ? "bg-red" : "bg-amber-400")} aria-hidden />
                  <span className="font-medium text-ink">{alert.message || (alert.type ? labelize(alert.type) : "Alert")}</span>
                  {(alert.course?.title || alert.courseTitle) && <span className="text-sm text-muted">{courseLabel(alert)}</span>}
                  {alert.severity && (
                    <span className="ml-auto text-xs font-semibold uppercase tracking-[0.1em] text-red-700">{labelize(alert.severity)}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section aria-labelledby="courses-heading" className="desk-section">
        <div className="pt-7">
          <SectionHead title="Your courses" href="/portal/student/courses" action="All courses">
            {active.length > 0 && <span className="text-sm text-muted">{active.length} active</span>}
          </SectionHead>
          {enrollments.length === 0 ? (
            <EmptyState
              as="h3"
              title="No course attached yet"
              description="Your programme appears here once your admission is confirmed."
              icon={BookOpen}
              action={
                <ButtonLink href="/portal/student/discover" size="sm">
                  Discover courses
                </ButtonLink>
              }
            />
          ) : (
            <ul className="mt-3 flex flex-col">
              {enrollments.map((enrollment, index) => (
                <li key={enrollment.id ?? index} className={cn(index > 0 && "border-t border-line")}>
                  <Link
                    href={`/portal/student/courses/${enrollment.courseId}`}
                    className="desk-lift group grid gap-x-6 gap-y-2 py-4 sm:grid-cols-[1fr_minmax(9rem,14rem)_auto] sm:items-center"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-ink group-hover:text-accent">{courseLabel(enrollment)}</span>
                      <span className="block text-xs text-muted">
                        {enrollment.batch?.code ? `${enrollment.batch.code} · ` : ""}
                        {enrollment.status ? labelize(enrollment.status) : "Enrolled"}
                      </span>
                    </span>
                    <Progress value={num(enrollment.progressPct)} label="Progress" tone={enrollment.status === "COMPLETED" ? "success" : "accent"} />
                    <ArrowRight className="hidden size-4 text-ink-300 group-hover:text-accent sm:block" strokeWidth={2} aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section aria-labelledby="attendance-heading" className="desk-section">
        <div className="pt-7">
          <SectionHead title="Attendance" href="/portal/student/attendance" action="Details">
            {data.attendanceRate != null && <span className="desk-figure text-sm text-ink">{formatPercent(data.attendanceRate)}</span>}
          </SectionHead>
          {attendanceRows.length === 0 ? (
            <p className="mt-3 flex items-center gap-2 text-sm text-muted">
              <CalendarDays className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
              No marks yet — each class you attend appears here as a square.
            </p>
          ) : (
            <div className="mt-4">
              <AttendanceHeatmap rows={attendanceRows} timeZone={timeZone} />
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="milestones-heading" className="desk-section">
        <div className="pt-7">
          <SectionHead title="Milestones" href="/portal/student/timeline" action="Timeline" />
          {milestones.length === 0 ? (
            <p className="mt-3 flex items-center gap-2 text-sm text-muted">
              <ClipboardList className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
              Milestones you reach are listed here.
            </p>
          ) : (
            <ul className="mt-3 flex flex-col">
              {milestones.map((milestone, index) => (
                <li key={milestone.id ?? index} className={cn("flex items-start gap-3 py-3", index > 0 && "border-t border-line")}>
                  <CircleCheck
                    className={cn("mt-0.5 size-[18px] shrink-0", milestone.achieved ? "text-success-600" : "text-ink-300")}
                    strokeWidth={1.75}
                    aria-hidden
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-ink">{milestone.title || "Milestone"}</p>
                    <p className="text-sm text-muted">
                      {milestone.achieved && milestone.achievedAt
                        ? `Reached ${formatDateTime(milestone.achievedAt, timeZone)}`
                        : milestone.course?.title || "Not reached yet"}
                    </p>
                  </div>
                  {milestone.achieved && milestone.achievedAt ? (
                    <time className="desk-figure shrink-0 text-xs text-muted" {...dateAttributes(milestone.achievedAt)}>
                      {formatDateTime(milestone.achievedAt, timeZone)}
                    </time>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {alerts.length > 0 && (
        <p className="flex items-center gap-2 text-xs text-muted">
          <TriangleAlert className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
          <Megaphone className="hidden" aria-hidden />
          Alerts come from your mentors and close when the work improves.
        </p>
      )}
    </div>
  );
}
