import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Clock, FileText, FlaskConical, ListChecks, NotebookPen, CircleCheck } from "lucide-react";
import { Badge, Card, CardBody, CardHeader, EmptyState, PortalPage, StatCard } from "@/components/ui";
import { Deferred, LoadError, StatusBadge } from "@/components/portal";
import { formatDate, formatMinutes, formatNumber, num } from "@/lib/client/format";
import { load, sessionUser } from "@/lib/client/server";
import {
  completionOf,
  courseLabel,
  detailCourse,
  detailPart,
  list,
  type AssignmentItem,
  type CourseModuleItem,
  type LabItem,
  type MilestoneProgress,
  type ModuleLesson,
  type QuizItem,
  type StudentCourseDetail,
} from "@/lib/client/student";

export const metadata: Metadata = { title: "Course" };

interface CoursePageProps {
  params: Promise<{ courseId: string }>;
}

export default function CoursePage({ params }: CoursePageProps) {
  return (
    <Deferred>
      <Course params={params} />
    </Deferred>
  );
}

// `params` is read inside the Suspense boundary set by `Deferred`.
async function Course({ params }: CoursePageProps) {
  const { courseId } = await params;
  const [result, user] = await Promise.all([load<StudentCourseDetail>(`/api/student/courses/${encodeURIComponent(courseId)}`), sessionUser()]);
  if (!result.ok && result.error.status === 404) notFound();
  const timeZone = user?.timezone ?? null;

  return (
    <PortalPage
      title={result.ok ? courseLabel({ course: detailCourse(result.data) }) : "Course"}
      breadcrumbs={[{ label: "My Courses", href: "/portal/student/courses" }, { label: "Course" }]}
    >
      {!result.ok ? <LoadError error={result.error} /> : <CourseContent detail={result.data} timeZone={timeZone} />}
    </PortalPage>
  );
}

function CourseContent({ detail, timeZone }: { detail: StudentCourseDetail; timeZone: string | null }) {
  const course = detailCourse(detail);
  const enrollment = detail.enrollment ?? null;
  const modules = detailPart<CourseModuleItem>(detail, "modules");
  const assignments = detailPart<AssignmentItem>(detail, "assignments");
  const quizzes = detailPart<QuizItem>(detail, "quizzes");
  const labs = detailPart<LabItem>(detail, "labs");
  const milestones = detailPart<MilestoneProgress>(detail, "milestones");

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Status" value={enrollment ? <StatusBadge status={enrollment.status} /> : "—"} />
        <StatCard label="Progress" value={`${Math.round(num(enrollment?.progressPct))}%`} />
        <StatCard label="Final grade" value={enrollment?.finalGrade == null ? "—" : formatNumber(enrollment.finalGrade)} />
        <StatCard label="Duration" value={course.durationWeeks ? `${num(course.durationWeeks)} weeks` : "—"} />
      </div>

      {(course.description || course.level || course.code) && (
        <Card>
          <CardBody className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-2">
              {course.code && <Badge variant="neutral">{course.code}</Badge>}
              {course.level && <Badge variant="blue">{course.level}</Badge>}
            </div>
            {course.description && <p className="text-sm leading-relaxed text-ink-700">{course.description}</p>}
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader as="h2" title="Course content" description="Modules and lessons, in the order your mentor teaches them." />
        <CardBody>
          {modules.length === 0 ? (
            <EmptyState as="h3" title="No modules yet" description="Your mentor hasn’t published the course content so far." />
          ) : (
            <ol className="flex flex-col gap-4">
              {modules.map((module, index) => (
                <li key={module.id ?? index} className="rounded-card border border-line p-4">
                  <p className="font-semibold text-ink">
                    {module.order != null && <span className="text-muted">{num(module.order)}. </span>}
                    {module.title || "Untitled module"}
                  </p>
                  {module.description && <p className="mt-1 text-sm text-muted">{module.description}</p>}
                  {list(module.lessons).length > 0 && (
                    <ul className="mt-3 flex flex-col gap-2">
                      {list<ModuleLesson>(module.lessons).map((lesson, lessonIndex) => (
                        <li key={lesson.id ?? lessonIndex} className="flex items-center justify-between gap-3 text-sm">
                          <span className="flex min-w-0 items-center gap-2">
                            <FileText className="size-4 shrink-0 text-muted" strokeWidth={1.75} aria-hidden />
                            <span className="truncate text-ink">{lesson.title || "Untitled lesson"}</span>
                          </span>
                          {lesson.durationMinutes ? (
                            <span className="flex shrink-0 items-center gap-1 text-muted">
                              <Clock className="size-3.5" strokeWidth={1.75} aria-hidden />
                              {formatMinutes(lesson.durationMinutes)}
                            </span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
          )}
        </CardBody>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader as="h2" title="Assignments" />
          <CardBody>
            <ContentList
              icon={<NotebookPen className="size-4 text-muted" strokeWidth={1.75} aria-hidden />}
              items={assignments.map((item) => ({
                id: item.id,
                label: item.title,
                meta: item.dueAt ? <span className="text-xs text-muted">Due {formatDate(item.dueAt, timeZone)}</span> : undefined,
                href: `/portal/student/assignments/${item.id}`,
              }))}
              empty="No assignments in this course yet."
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader as="h2" title="Quizzes" />
          <CardBody>
            <ContentList
              icon={<ListChecks className="size-4 text-muted" strokeWidth={1.75} aria-hidden />}
              items={quizzes.map((item) => ({ id: item.id, label: item.title, href: `/portal/student/quizzes/${item.id}` }))}
              empty="No quizzes in this course yet."
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader as="h2" title="Labs" />
          <CardBody>
            <ContentList
              icon={<FlaskConical className="size-4 text-muted" strokeWidth={1.75} aria-hidden />}
              items={labs.map((item) => ({
                id: item.id,
                label: item.title,
                meta: <LabStatus lab={item} />,
                href: "/portal/student/labs",
              }))}
              empty="No labs in this course yet."
            />
          </CardBody>
        </Card>
      </div>

      {milestones.length > 0 && (
        <Card>
          <CardHeader as="h2" title="Milestones" />
          <CardBody>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {milestones.map((milestone, index) => (
                <li key={milestone.id ?? index} className="flex items-start gap-3 rounded-card border border-line p-4">
                  <CircleCheck
                    className={`mt-0.5 size-5 shrink-0 ${milestone.achieved ? "text-success-600" : "text-ink-300"}`}
                    strokeWidth={1.75}
                    aria-hidden
                  />
                  <div>
                    <p className="font-medium text-ink">{milestone.title || "Milestone"}</p>
                    {milestone.description && <p className="mt-0.5 text-sm text-muted">{milestone.description}</p>}
                  </div>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}
    </div>
  );
}

function ContentList({
  icon,
  items,
  empty,
}: {
  icon: React.ReactNode;
  items: { id: string; label: string; meta?: React.ReactNode; href: string }[];
  empty: string;
}) {
  if (items.length === 0) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <ul className="flex flex-col divide-y divide-line">
      {items.map((item) => (
        <li key={item.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
          <Link href={item.href} className="flex min-w-0 items-center gap-2 text-sm font-medium text-ink underline-offset-4 hover:text-red-700 hover:underline">
            {icon}
            <span className="truncate">{item.label}</span>
          </Link>
          {item.meta && <span className="shrink-0 text-xs text-muted">{item.meta}</span>}
        </li>
      ))}
    </ul>
  );
}

function LabStatus({ lab }: { lab: LabItem }) {
  const completion = completionOf(lab);
  return completion ? <StatusBadge status={completion.status} size="sm" /> : <span className="text-xs text-muted">Not started</span>;
}
