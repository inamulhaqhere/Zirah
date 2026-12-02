"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, ChevronRight, Clock3, ExternalLink, FileText, FlaskConical, ListChecks, PlayCircle, Target } from "lucide-react";
import { Badge, ButtonLink, Card, CardBody, CardHeader, EmptyState, PortalPage } from "@/components/ui";
import { Deferred } from "@/components/portal/deferred";
import { LoadError } from "@/components/portal/states";
import { apiGet, toApiError } from "@/lib/client/api";
import type { ApiFetchError } from "@/lib/client/api-error";
import { formatMinutes } from "@/lib/client/format";
import { cn } from "@/components/ui/cn";

interface LessonView {
  id: string;
  title: string;
  description: string | null;
  type: string;
  contentUrl: string | null;
  durationMinutes: number | null;
  order: number;
}
interface ModuleView {
  id: string;
  title: string;
  description: string | null;
  order: number;
  lessons: LessonView[];
}
interface CourseView {
  id: string;
  title: string;
  code: string;
  description: string | null;
  modules: ModuleView[];
  assignments: Array<{ id: string; title: string; dueAt: string; submission: unknown | null }>;
  quizzes: Array<{ id: string; title: string }>;
  labs: Array<{ id: string; title: string; estimatedMinutes: number | null }>;
  milestones: Array<{ id: string; title: string; achieved: boolean }>;
  feedback: Array<{ id: string; title?: string | null; message: string; createdAt: string }>;
}

const TYPE_ICON: Record<string, typeof FileText> = {
  VIDEO: PlayCircle,
  READING: FileText,
  LIVE: PlayCircle,
  LAB: FlaskConical,
  QUIZ: ListChecks,
};

const seenKey = (courseId: string) => `zirah-course-seen-${courseId}`;
const lastKey = (courseId: string) => `zirah-course-last-${courseId}`;

function readSeen(courseId: string): string[] {
  try {
    const raw = window.localStorage.getItem(seenKey(courseId));
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === "string") : [];
  } catch {
    return [];
  }
}

function Ring({ done, total }: { done: number; total: number }) {
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);
  return (
    <span className="flex items-center gap-2" aria-label={`${done} of ${total} lessons opened`}>
      <span className="relative flex size-11 items-center justify-center">
        <svg viewBox="0 0 36 36" className="size-11 -rotate-90" aria-hidden>
          <circle cx="18" cy="18" r="15.5" fill="none" stroke="currentColor" strokeWidth="3" className="text-line" />
          <circle
            cx="18" cy="18" r="15.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"
            strokeDasharray={`${(pct / 100) * 97.4} 97.4`} className="text-accent transition-[stroke-dasharray] duration-500 motion-reduce:transition-none"
          />
        </svg>
        <span className="absolute text-[11px] font-semibold text-ink">{pct}%</span>
      </span>
      <span className="text-xs text-muted">{done}/{total} lessons</span>
    </span>
  );
}

export function CoursePlayer({ courseId }: { courseId: string }) {
  return (
    <Deferred>
      <Player courseId={courseId} />
    </Deferred>
  );
}

function Player({ courseId }: { courseId: string }) {
  const [course, setCourse] = useState<CourseView | null>(null);
  const [error, setError] = useState<ApiFetchError | null>(null);
  const [seen, setSeen] = useState<string[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await apiGet<CourseView>(`/api/student/courses/${courseId}`);
        if (cancelled) return;
        setCourse(data);
        const opened = readSeen(courseId);
        setSeen(opened);
        const lessons = data.modules.flatMap((module) => module.lessons);
        const remembered = window.localStorage.getItem(lastKey(courseId));
        const firstUnopened = lessons.find((lesson) => !opened.includes(lesson.id));
        const rememberedLesson = lessons.find((lesson) => lesson.id === remembered);
        setActiveId(rememberedLesson?.id ?? firstUnopened?.id ?? lessons[0]?.id ?? null);
      } catch (err) {
        if (!cancelled) setError(toApiError(err));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [courseId]);

  const lessons = useMemo(() => course?.modules.flatMap((module) => module.lessons.map((lesson) => ({ ...lesson, moduleTitle: module.title }))) ?? [], [course]);
  const active = lessons.find((lesson) => lesson.id === activeId) ?? lessons[0] ?? null;
  const activeIndex = active ? lessons.findIndex((lesson) => lesson.id === active.id) : -1;

  const open = useCallback(
    (lesson: LessonView) => {
      setActiveId(lesson.id);
      try {
        window.localStorage.setItem(lastKey(courseId), lesson.id);
        const next = Array.from(new Set([...readSeen(courseId), lesson.id]));
        window.localStorage.setItem(seenKey(courseId), JSON.stringify(next));
        setSeen(next);
      } catch {
        /* storage is a convenience */
      }
    },
    [courseId]
  );

  const move = (step: number) => {
    if (activeIndex < 0) return;
    const next = lessons[activeIndex + step];
    if (!next) return;
    open(next);
    const option = listRef.current?.querySelector<HTMLElement>(`[data-lesson="${next.id}"]`);
    option?.scrollIntoView({ block: "nearest" });
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (event.key === "ArrowRight" || event.key === "j") {
        event.preventDefault();
        move(1);
      } else if (event.key === "ArrowLeft" || event.key === "k") {
        event.preventDefault();
        move(-1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (error) {
    return (
      <PortalPage title="Course" description="Open the lessons of this course.">
        <LoadError error={error} />
      </PortalPage>
    );
  }
  if (!course) {
    return (
      <PortalPage title="Course" description="Opening your course…">
        <div className="h-64 animate-pulse rounded-panel bg-mist" aria-hidden />
        <span className="sr-only" role="status">Loading course</span>
      </PortalPage>
    );
  }

  const Icon = active ? TYPE_ICON[active.type] ?? BookOpen : BookOpen;
  const done = lessons.filter((lesson) => seen.includes(lesson.id)).length;
  const openAssignment = course.assignments.find((assignment) => !assignment.submission);

  return (
    <PortalPage
      title={course.title}
      description={course.description ?? `${course.code} · open a lesson to begin.`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Ring done={done} total={lessons.length} />
          <ButtonLink href="/portal/student/courses" variant="secondary" size="sm" leftIcon={<ArrowLeft />}>
            All courses
          </ButtonLink>
        </div>
      }
    >
      {lessons.length === 0 ? (
        <EmptyState icon={BookOpen} title="No lessons published yet" description="Your mentor is still preparing this course. Lessons appear here as soon as they are published." />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
          <nav aria-label="Course lessons" className="lg:sticky lg:top-24 lg:self-start">
            <Card>
              <CardHeader title="Modules" description={`${course.modules.length} module${course.modules.length === 1 ? "" : "s"}`} />
              <CardBody className="p-2">
                <ol ref={listRef} className="flex flex-col gap-1">
                  {course.modules.map((module) => (
                    <li key={module.id}>
                      <p className="px-2 pt-2 pb-1 text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">{module.title}</p>
                      <ul className="flex flex-col">
                        {module.lessons.map((lesson) => {
                          const LessonIcon = TYPE_ICON[lesson.type] ?? BookOpen;
                          const isActive = active?.id === lesson.id;
                          const isSeen = seen.includes(lesson.id);
                          return (
                            <li key={lesson.id}>
                              <button
                                type="button"
                                data-lesson={lesson.id}
                                onClick={() => open(lesson)}
                                aria-current={isActive ? "true" : undefined}
                                className={cn(
                                  "flex min-h-11 w-full items-center gap-2 rounded-control px-2 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2",
                                  isActive ? "bg-accent-soft font-medium text-ink" : "text-ink-700 hover:bg-mist"
                                )}
                              >
                                <LessonIcon className={cn("size-4 shrink-0", isSeen ? "text-accent" : "text-muted")} strokeWidth={1.8} aria-hidden />
                                <span className="min-w-0 flex-1 truncate">{lesson.title}</span>
                                {isSeen && <CheckCircle2 className="size-3.5 shrink-0 text-accent" aria-label="Opened" />}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </li>
                  ))}
                </ol>
              </CardBody>
            </Card>
          </nav>

          <div className="flex min-w-0 flex-col gap-5">
            <Card>
              <CardBody className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="neutral">{active?.moduleTitle}</Badge>
                  <Badge variant="blue">{active?.type.toLowerCase()}</Badge>
                  {active?.durationMinutes ? (
                    <span className="inline-flex items-center gap-1 text-xs text-muted">
                      <Clock3 className="size-3.5" aria-hidden /> {formatMinutes(active.durationMinutes)}
                    </span>
                  ) : null}
                </div>
                <h2 className="text-xl font-semibold text-ink sm:text-2xl">{active?.title}</h2>
                <p className="text-sm leading-relaxed text-ink-700">{active?.description ?? "Open the material for this lesson below."}</p>
                <div className="flex flex-wrap items-center gap-2">
                  {active?.contentUrl ? (
                    <ButtonLink href={active.contentUrl} newTab rel="noopener noreferrer" leftIcon={<Icon />}>
                      Open lesson
                    </ButtonLink>
                  ) : (
                    <ButtonLink href={`/portal/student/assignments`} variant="secondary" leftIcon={<FileText />}>
                      See related assignment
                    </ButtonLink>
                  )}
                  <button
                    type="button"
                    onClick={() => move(1)}
                    disabled={activeIndex >= lessons.length - 1}
                    className="inline-flex h-10 items-center gap-2 rounded-control border border-line bg-white px-3 text-sm font-medium text-ink transition-colors hover:bg-mist disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Next lesson <ArrowRight className="size-4" aria-hidden /> <kbd className="hidden text-[11px] text-muted sm:inline">→</kbd>
                  </button>
                </div>
                <p className="text-xs text-muted">Use ← → or j / k to move between lessons.</p>
              </CardBody>
            </Card>

            {openAssignment && (
              <Card>
                <CardBody className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">{openAssignment.title}</p>
                    <p className="text-xs text-muted">Due {new Date(openAssignment.dueAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })} · not submitted</p>
                  </div>
                  <Link href="/portal/student/assignments" className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
                    Submit <ChevronRight className="size-4" aria-hidden />
                  </Link>
                </CardBody>
              </Card>
            )}

            <div className="grid gap-4 sm:grid-cols-3">
              {[
                { label: "Assignments", value: course.assignments.length, icon: FileText },
                { label: "Quizzes", value: course.quizzes.length, icon: ListChecks },
                { label: "Milestones", value: `${course.milestones.filter((m) => m.achieved).length}/${course.milestones.length}`, icon: Target },
              ].map((item) => (
                <div key={item.label} className="rounded-panel border border-line bg-white p-4">
                  <item.icon className="size-4 text-muted" aria-hidden />
                  <p className="mt-2 text-lg font-semibold text-ink">{item.value}</p>
                  <p className="text-xs text-muted">{item.label}</p>
                </div>
              ))}
            </div>

            {course.feedback.length > 0 && (
              <Card>
                <CardHeader title="Mentor feedback" description="Notes attached to this course." />
                <CardBody className="flex flex-col gap-3">
                  {course.feedback.slice(0, 4).map((note) => (
                    <div key={note.id} className="rounded-card border border-line p-3">
                      <p className="text-sm text-ink-700">{note.message}</p>
                      <p className="mt-1 text-xs text-muted">{new Date(note.createdAt).toLocaleDateString()}</p>
                    </div>
                  ))}
                </CardBody>
              </Card>
            )}

            <p className="text-xs text-muted">
              Progress is remembered on this device. Your mentor sees graded work and milestones, not which lesson you opened.
            </p>
          </div>
        </div>
      )}
    </PortalPage>
  );
}
