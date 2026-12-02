import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, CalendarDays, CircleCheck, ClipboardList, TriangleAlert } from "lucide-react";
import { Badge, ButtonLink, Card, CardBody, CardHeader, EmptyState, PortalPage, Progress, StatCard } from "@/components/ui";
import { Deferred, LoadError } from "@/components/portal";
import { JoinSessionLink } from "@/components/portal/student/join-session-link";
import { NextClassHero } from "@/components/portal/student/next-class";
import { AttendanceHeatmap } from "@/components/portal/student/attendance-heatmap";
import { dateAttributes, formatDateTime, formatPercent, labelize, num, personName, toDate } from "@/lib/client/format";
import { load, sessionUser } from "@/lib/client/server";
import { courseLabel, isLiveEnrollment, list, type AlertItem, type AttendanceRow, type EnrollmentLike, type MilestoneProgress, type SessionItem, type StudentOverview } from "@/lib/client/student";
import { statusTone } from "@/components/portal/status-badge";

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
      title={firstName ? `Welcome back, ${firstName}` : "Welcome back"}
      description="Where you stand today across your courses."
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

function ContinueLearning({ enrollments }: { enrollments: EnrollmentLike[] }) {
  const current = [...enrollments].sort((a, b) => num(b.progressPct) - num(a.progressPct))[0];
  const progress = current ? num(current.progressPct) : 0;
  return (
    <Card className="animate-rise">
      <CardBody>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-[0.14em] text-accent uppercase">Continue learning</p>
            {current ? (
              <>
                <h2 className="mt-2 font-display text-2xl leading-tight text-text">{courseLabel(current)}</h2>
                <p className="mt-1 text-sm text-muted">
                  {progress > 0 ? `${Math.round(progress)}% complete` : "Not started yet"} · pick up where you left off.
                </p>
              </>
            ) : (
              <>
                <h2 className="mt-2 font-display text-2xl leading-tight text-text">You are not enrolled yet</h2>
                <p className="mt-1 text-sm text-muted">Browse the catalogue and enroll in your first programme.</p>
              </>
            )}
          </div>
          <ButtonLink
            href={current?.courseId ? `/portal/student/courses/${current.courseId}` : "/portal/student/discover"}
            variant="primary"
            rightIcon={<ArrowRight />}
          >
            {current ? "Resume course" : "Browse courses"}
          </ButtonLink>
        </div>
        {current && (
          <div className="mt-4 max-w-md">
            <Progress value={progress} />
          </div>
        )}
      </CardBody>
    </Card>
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
  const enrollments = list<EnrollmentLike>(data.enrollments);
  const active = enrollments.filter(isLiveEnrollment);
  const sessions = list<SessionItem>(data.upcomingSessions);
  const alerts = list<AlertItem>(data.alerts);
  const milestones = list<MilestoneProgress>(data.milestones);
  const pending = num(data.pendingAssignments);

  return (
    <div className="flex flex-col gap-6">
      {sessions.length > 0 && sessions[0] && <NextClassHero session={sessions[0]} timeZone={timeZone} />}

      <ContinueLearning enrollments={active} />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard className="animate-rise stagger-1" label="Active courses" value={active.length} icon={BookOpen} />
        <StatCard className="animate-rise stagger-2" label="Attendance" value={data.attendanceRate == null ? "—" : formatPercent(data.attendanceRate)} icon={CalendarDays} />
        <StatCard className="animate-rise stagger-3" label="Assignments to do" value={pending} icon={ClipboardList} hint={pending > 0 ? "Across your courses" : "Nothing pending"} />
        <StatCard className="animate-rise stagger-4" label="Open alerts" value={alerts.length} icon={TriangleAlert} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="animate-rise stagger-2">
          <CardHeader
            as="h2"
            title="Upcoming classes"
            actions={
              <ButtonLink href="/portal/student/schedule" variant="ghost" size="sm" rightIcon={<ArrowRight />}>
                Schedule
              </ButtonLink>
            }
          />
          <CardBody>
            {sessions.length === 0 ? (
              <EmptyState as="h3" title="No upcoming classes" description="New sessions appear here as soon as your mentor schedules them." icon={CalendarDays} />
            ) : (
              <ul className="flex flex-col divide-y divide-line">
                {sessions.map((session, index) => (
                  <li key={session.id ?? index} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink">{courseLabel(session)}</p>
                      <p className="mt-0.5 text-sm text-muted">
                        <time {...dateAttributes(session.startsAt)}>{formatDateTime(session.startsAt, timeZone)}</time>
                        {session.mentor && <span> · {personName(session.mentor)}</span>}
                      </p>
                    </div>
                    <div className="shrink-0">
                      <JoinSessionLink session={session} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            as="h2"
            title="Improvement alerts"
            actions={
              <ButtonLink href="/portal/student/feedback" variant="ghost" size="sm" rightIcon={<ArrowRight />}>
                Feedback
              </ButtonLink>
            }
          />
          <CardBody>
            {alerts.length === 0 ? (
              <EmptyState as="h3" title="No open alerts" description="If a mentor raises a concern, it will show up here with what to do next." icon={CircleCheck} />
            ) : (
              <ul className="flex flex-col gap-3">
                {alerts.map((alert, index) => (
                  <li key={alert.id ?? index} className="rounded-card border border-line p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-ink">{alert.type ? labelize(alert.type) : "Alert"}</p>
                      {alert.severity && <Badge variant={statusTone(alert.severity)}>{labelize(alert.severity)}</Badge>}
                    </div>
                    {(alert.course?.title || alert.courseTitle) && <p className="mt-1 text-sm text-muted">{courseLabel(alert)}</p>}
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>

      <Card className="animate-rise stagger-2">
        <CardHeader
          as="h2"
          title="Attendance streak"
          actions={
            <ButtonLink href="/portal/student/attendance" variant="ghost" size="sm" rightIcon={<ArrowRight />}>
              Details
            </ButtonLink>
          }
        />
        <CardBody>
          {attendanceRows.length === 0 ? (
            <EmptyState as="h3" title="No attendance yet" description="Every class you attend shows up here as a coloured square." icon={CalendarDays} />
          ) : (
            <AttendanceHeatmap rows={attendanceRows} timeZone={timeZone} />
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          as="h2"
          title="Your courses"
          actions={
            <ButtonLink href="/portal/student/courses" variant="secondary" size="sm">
              All courses
            </ButtonLink>
          }
        />
        <CardBody>
          {enrollments.length === 0 ? (
            <EmptyState
              as="h3"
              title="You aren’t enrolled in a course yet"
              description="Once your admission is confirmed, your courses and progress appear here."
              icon={BookOpen}
              action={
                <ButtonLink href="/portal/student/discover" size="sm">
                  Discover courses
                </ButtonLink>
              }
            />
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2">
              {enrollments.map((enrollment, index) => (
                <li key={enrollment.id ?? index}>
                  <Link
                    href={`/portal/student/courses/${enrollment.courseId}`}
                    className="block rounded-card border border-line p-4 transition-colors hover:border-ink-300 hover:bg-mist/40"
                  >
                    <p className="truncate font-semibold text-ink">{courseLabel(enrollment)}</p>
                    <div className="mt-3">
                      <Progress value={num(enrollment.progressPct)} label="Progress" tone={enrollment.status === "COMPLETED" ? "success" : "red"} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader as="h2" title="Recent milestones" />
        <CardBody>
          {milestones.length === 0 ? (
            <EmptyState as="h3" title="No milestones yet" description="Milestones you reach in your courses are listed here." icon={CircleCheck} />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {milestones.map((milestone, index) => (
                <li key={milestone.id ?? index} className="flex items-start gap-3 rounded-card border border-line p-4">
                  <CircleCheck
                    className={`mt-0.5 size-5 shrink-0 ${milestone.achieved ? "text-success-600" : "text-ink-300"}`}
                    strokeWidth={1.75}
                    aria-hidden
                  />
                  <div className="min-w-0">
                    <p className="font-medium text-ink">{milestone.title || "Milestone"}</p>
                    <p className="mt-0.5 text-sm text-muted">
                      {milestone.achieved && milestone.achievedAt
                        ? `Reached ${formatDateTime(milestone.achievedAt, timeZone)}`
                        : milestone.course?.title || "Not reached yet"}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
