import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, CalendarDays, CircleCheck, Megaphone, TriangleAlert } from "lucide-react";
import { ButtonLink, FigureStrip, PortalPage, Progress } from "@/components/ui";
import { Deferred, LoadError } from "@/components/portal";
import { AttendanceHeatmap } from "@/components/portal/student/attendance-heatmap";
import { NextClassHero } from "@/components/portal/student/next-class";
import { WeekBoard } from "@/components/portal/student/week-board";
import { dateAttributes, dueState, formatDateTime, formatPercent, labelize } from "@/lib/client/format";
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

/** Weekly presence ratio for the last eight weeks, oldest first; null weeks skipped. */
function weeklyPresence(rows: AttendanceRow[]): number[] {
  const buckets = new Map<string, { present: number; total: number }>();
  for (const row of rows) {
    if (!row.startsAt || !row.status) continue;
    const date = new Date(row.startsAt);
    if (Number.isNaN(date.getTime())) continue;
    const monday = new Date(date);
    monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
    const key = monday.toISOString().slice(0, 10);
    const bucket = buckets.get(key) ?? { present: 0, total: 0 };
    bucket.total += 1;
    if (row.status === "PRESENT") bucket.present += 1;
    buckets.set(key, bucket);
  }
  return [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-8)
    .map(([, bucket]) => (bucket.total > 0 ? bucket.present / bucket.total : 0));
}

function StandingStrip({
  active,
  attendanceRate,
  pending,
  alerts,
  presence,
}: {
  active: number;
  attendanceRate: unknown;
  pending: number;
  alerts: number;
  presence?: number[];
}) {
  const attendance = attendanceRate == null ? null : formatPercent(attendanceRate as number | string);

  return (
    <FigureStrip
      items={[
        { label: "Active courses", value: String(active), note: active === 1 ? "programme running" : "programmes running" },
        {
          label: "Attendance",
          value: attendance ?? "Not marked",
          note: attendance ? "across your classes" : "first class not marked yet",
          spark: presence && presence.length >= 2 ? { values: presence, label: "Weekly attendance, last eight weeks" } : null,
        },
        {
          label: "To do",
          value: String(pending),
          note: pending === 0 ? "nothing pending" : pending === 1 ? "assignment due" : "assignments due",
          attention: pending > 0,
        },
        { label: "Open alerts", value: String(alerts), note: alerts === 0 ? "nothing raised" : "from your mentors", attention: alerts > 0 },
      ]}
    />
  );
}

/**
 * A new student's page opens with the way in, not four zeros: the three
 * steps sit in the page's one warm band, numbered, with the exits inline.
 */
function StartPath() {
  const steps = [
    { title: "Choose your programme", body: "Compare the tracks and enroll in the one that fits your goal.", href: "/portal/student/discover", cta: "Browse programmes" },
    { title: "Attend your first class", body: "Your mentor schedules the batch; the session lands in this week's grid.", href: "/portal/student/schedule", cta: "Open schedule" },
    { title: "Submit your first assignment", body: "Work is graded with written feedback, and counts toward your certificate.", href: "/portal/student/assignments", cta: "See assignments" },
  ];

  return (
    <section className="desk-hero relative overflow-hidden p-6 sm:p-8" aria-labelledby="start-heading">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">Getting started</p>
      <h2
        id="start-heading"
        className="mt-2.5 max-w-2xl font-display text-[26px] leading-[1.15] tracking-[-0.015em] text-ink sm:text-[32px]"
      >
        Three steps to your first class
      </h2>
      <p className="mt-2 max-w-xl text-sm text-muted">
        Nothing is on your calendar yet. Pick a programme and this page fills in as your batch is scheduled.
      </p>

      <ol className="mt-7 grid gap-6 border-t border-[var(--desk-band-line)] pt-5 sm:grid-cols-3 sm:gap-0">
        {steps.map((step, index) => (
          <li
            key={step.title}
            className={cn(
              "flex min-w-0 flex-col",
              index > 0 && "sm:border-l sm:border-[var(--desk-band-line)] sm:pl-6"
            )}
          >
            <span className="desk-figure flex size-8 items-center justify-center rounded-control border border-[var(--desk-band-line)] bg-white/60 text-[13px] text-ink">
              {String(index + 1).padStart(2, "0")}
            </span>
            <p className="mt-3 font-medium text-ink">{step.title}</p>
            <p className="mt-1 flex-1 text-sm text-muted">{step.body}</p>
            <Link
              href={step.href}
              className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
            >
              {step.cta}
              <ArrowRight className="size-3.5" strokeWidth={2} aria-hidden />
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * The one thing worth doing next, named plainly: an open student should never
 * have to scan four sections to work out what is due.
 */
function NextAction({ assignment }: { assignment: NonNullable<StudentOverview["nextAssignment"]> }) {
  const due = dueState(assignment.dueAt);
  const course = courseLabel(assignment);

  return (
    <section
      aria-labelledby="next-action-heading"
      className="flex flex-col gap-3 rounded-card border border-line bg-surface-2 p-5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">Next step</p>
        <h2 id="next-action-heading" className="mt-1.5 truncate font-display text-lg leading-tight text-ink">
          {assignment.title || "Assignment"}
        </h2>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-sm text-muted">
          {course && <span className="truncate">{course}</span>}
          {due && (
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                due.tone === "soon" ? "bg-amber-100 text-amber-900" : "bg-surface text-muted"
              )}
            >
              {due.label}
            </span>
          )}
          {assignment.dueAt && (
            <time {...dateAttributes(assignment.dueAt)} className="text-xs text-muted">
              {formatDateTime(assignment.dueAt)}
            </time>
          )}
        </p>
      </div>
      <ButtonLink href="/portal/student/assignments" variant="accent" rightIcon={<ArrowRight />} className="shrink-0">
        Open assignment
      </ButtonLink>
    </section>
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
  const nextAssignment = data.nextAssignment ?? null;

  // A brand-new student gets the guided band and a short page, not a stack of
  // empty sections. Anyone with a programme keeps the full desk.
  const newStudent = !next && enrollments.length === 0;
  const showStanding = enrollments.length > 0;
  const showAside = !newStudent && (alerts.length > 0 || milestones.length > 0 || active.length > 0 || sessions.length > 1);
  const showAttendance = !newStudent || attendanceRows.length > 0;
  const noContinue = !next && !newStudent;

  return (
    <div className="flex flex-col gap-9">
      {next ? <NextClassHero session={next} timeZone={timeZone} /> : newStudent ? <StartPath /> : null}

      {showStanding && (
        <section aria-labelledby="standing-heading" className="animate-rise stagger-1">
          <h2 id="standing-heading" className="sr-only">
            Where you stand
          </h2>
          <StandingStrip
            active={active.length}
            attendanceRate={data.attendanceRate}
            pending={pending}
            alerts={alerts.length}
            presence={weeklyPresence(attendanceRows)}
          />
        </section>
      )}

      {showStanding && nextAssignment && (
        <div className="animate-rise stagger-1">
          <NextAction assignment={nextAssignment} />
        </div>
      )}

      <div
        className={cn(
          "flex flex-col gap-9",
          showAside && "xl:grid xl:grid-cols-[minmax(0,1fr)_19rem] xl:items-start xl:gap-x-10"
        )}
      >
        <div className="flex min-w-0 flex-col gap-9">
          {active.length > 0 && (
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

          <section aria-labelledby="week-heading" className={cn("animate-rise stagger-3", noContinue ? "pt-7" : "border-t border-line")}>
            <div className="pt-7">
              <SectionHead title="This week" href="/portal/student/schedule" action="Schedule" />
              <p className="mb-5 mt-1 text-sm text-muted">Every class in the week, including the days you are free.</p>
              <WeekBoard sessions={sessions} timeZone={timeZone} now={now} />
            </div>
          </section>
        </div>

        {showAside && (
          <aside className="flex min-w-0 flex-col gap-9 xl:sticky xl:top-24">
            <section aria-labelledby="alerts-heading" className="desk-section">
              <div className="pt-7">
                <SectionHead title="Improvement alerts" href="/portal/student/feedback" action="Feedback" />
                {alerts.length === 0 ? (
                  <p className="mt-3 flex items-center gap-2 text-sm text-muted">
                    <CircleCheck className="size-4 shrink-0 text-success-600" strokeWidth={1.75} aria-hidden />
                    Nothing raised by your mentors.
                  </p>
                ) : (
                  <ul className="mt-3 flex flex-col">
                    {alerts.map((alert, index) => (
                      <li
                        key={alert.id ?? index}
                        className={cn("flex flex-wrap items-baseline gap-x-2 gap-y-1 py-3", index > 0 && "border-t border-line")}
                      >
                        <span
                          className={cn(
                            "mt-1.5 size-1.5 shrink-0 rounded-full",
                            alert.severity === "HIGH" || alert.severity === "CRITICAL" ? "bg-red" : "bg-amber-400"
                          )}
                          aria-hidden
                        />
                        <span className="min-w-0 flex-1 text-sm font-medium text-ink">
                          {alert.message || (alert.type ? labelize(alert.type) : "Alert")}
                        </span>
                        {(alert.course?.title || alert.courseTitle) && (
                          <span className="w-full pl-3.5 text-xs text-muted">{courseLabel(alert)}</span>
                        )}
                        {alert.severity && (
                          <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-red-700">{labelize(alert.severity)}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            {milestones.length > 0 && (
              <section aria-labelledby="milestones-heading" className="desk-section">
                <div className="pt-7">
                  <SectionHead title="Milestones" href="/portal/student/timeline" action="Timeline" />
                  <ul className="mt-3 flex flex-col">
                    {milestones.map((milestone, index) => (
                      <li key={milestone.id ?? index} className={cn("flex items-start gap-3 py-3", index > 0 && "border-t border-line")}>
                        <CircleCheck
                          className={cn("mt-0.5 size-[18px] shrink-0", milestone.achieved ? "text-success-600" : "text-ink-300")}
                          strokeWidth={1.75}
                          aria-hidden
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-ink">{milestone.title || "Milestone"}</p>
                          <p className="text-xs text-muted">
                            {milestone.achieved && milestone.achievedAt
                              ? `Reached ${formatDateTime(milestone.achievedAt, timeZone)}`
                              : milestone.course?.title || "Not reached yet"}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            )}
            {sessions.length > 1 && (
              <section aria-labelledby="coming-up-heading" className="desk-section">
                <div className="pt-7">
                  <SectionHead title="Coming up" href="/portal/student/schedule" action="All" />
                  <ul className="mt-3 flex flex-col">
                    {sessions.slice(1, 5).map((session, index) => (
                      <li key={session.id ?? index} className={cn("py-3", index > 0 && "border-t border-line")}>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
                          {formatDateTime(session.startsAt, timeZone)}
                        </p>
                        <p className="mt-0.5 text-sm font-medium text-ink">
                          {session.title || session.course?.title || "Class"}
                        </p>
                        <p className="text-xs text-muted">{courseLabel(session)}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            )}
          </aside>
        )}
      </div>

      <section aria-labelledby="courses-heading" className="desk-section">
        <div className="pt-7">
          <SectionHead title="Your courses" href="/portal/student/courses" action="All courses">
            {active.length > 0 && <span className="text-sm text-muted">{active.length} active</span>}
          </SectionHead>
          {enrollments.length === 0 ? (
            <div className="mt-4 flex flex-col gap-4 border-t border-line py-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <BookOpen className="mt-0.5 size-[18px] shrink-0 text-ink-300" strokeWidth={1.75} aria-hidden />
                <div>
                  <p className="font-medium text-ink">No course attached yet</p>
                  <p className="text-sm text-muted">Your programme appears here once your admission is confirmed.</p>
                </div>
              </div>
              <ButtonLink href="/portal/student/discover" variant="secondary" size="sm" rightIcon={<ArrowRight />}>
                Discover courses
              </ButtonLink>
            </div>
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

      {showAttendance && (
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
      )}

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
