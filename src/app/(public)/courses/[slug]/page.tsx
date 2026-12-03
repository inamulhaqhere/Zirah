import type { Metadata } from "next";
import { breadcrumbJsonLd, courseJsonLd, pageMetadata } from "@/lib/seo";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { Alert, Badge, ButtonLink, Skeleton } from "@/components/ui";
import { CourseFacts } from "@/components/public/course-meta";
import { EnrollCta } from "@/components/public/enroll-cta";
import { CourseEnrollBar } from "@/components/public/course-enroll-bar";
import { getCourse, getCourseList, type PublicCourseDetail } from "@/components/public/data";
import { LESSON_TYPE_LABEL, LEVEL_LABEL, formatMinutes, formatPrice, formatWeeks, paragraphs, totalMinutes } from "@/components/public/format";
import { Container } from "@/components/public/section";
import { ShareRow } from "@/components/public/site-tools";

type Params = Promise<{ slug: string }>;

export const instant = false;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const course = (await getCourse(slug)).items[0];
  if (!course) return { title: "Course not found" };
  return pageMetadata({
    title: course.title,
    description: course.shortDescription,
    path: `/courses/${slug}`,
  });
}

export default function CoursePage({ params }: { params: Params }) {
  return (
    <main id="main-content" tabIndex={-1} className="flex-1 pt-10 outline-none">
      {/* The slug and the course data resolve at request time. */}
      <Suspense fallback={<CourseSkeleton />}>
        <CourseDetail params={params} />
      </Suspense>
    </main>
  );
}

async function CourseDetail({ params }: { params: Params }) {
  const { slug } = await params;
  const [{ items, available }, catalogue] = await Promise.all([getCourse(slug), getCourseList()]);

  if (!available) {
    return (
      <Container className="py-16">
        <Alert variant="danger" title="This course cannot be shown right now">
          The course page is temporarily unavailable. Please try again in a few minutes.
        </Alert>
        <ButtonLink href="/courses" variant="secondary" className="mt-6">
          Back to all courses
        </ButtonLink>
      </Container>
    );
  }

  const course = items[0];
  if (!course) notFound();
  const related = catalogue.available
    ? catalogue.items.filter((item) => item.slug !== course.slug && item.level === course.level).slice(0, 3)
    : [];

  return (
    <>
      <script
        type="application/ld+json"
        // Course and breadcrumb markup for search results.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([
            courseJsonLd(course),
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Courses", path: "/courses" },
              { name: course.title, path: `/courses/${course.slug}` },
            ]),
          ]),
        }}
      />
      <CourseHeader course={course} />
      <CourseBody course={course} />
      {related.length > 0 ? (
        <section aria-labelledby="related-heading" className="border-t border-line bg-mist/40 py-16">
          <Container>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-semibold tracking-[0.18em] text-accent uppercase">Keep going</p>
                <h2 id="related-heading" className="mt-2 text-2xl tracking-tight sm:text-3xl">Other programmes you may like</h2>
              </div>
              <Link href="/courses" className="text-sm font-semibold text-accent underline-offset-4 hover:underline">All courses</Link>
            </div>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((other) => (
                <li key={other.id}>
                  <Link
                    href={`/courses/${other.slug}`}
                    className="group flex h-full flex-col rounded-2xl border border-line bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <span className="text-[11px] font-bold tracking-[0.14em] text-red-700 uppercase">{other.code}</span>
                    <span className="mt-2 font-semibold text-ink group-hover:text-accent">{other.title}</span>
                    <span className="mt-2 line-clamp-2 text-sm text-muted">{other.shortDescription}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      ) : null}
      <Suspense fallback={null}>
        <CourseEnrollBar course={course} />
      </Suspense>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Header                                                             */
/* ------------------------------------------------------------------ */

function CourseHeader({ course }: { course: PublicCourseDetail }) {
  const lessonMinutes = totalMinutes(course.modules.flatMap((m) => m.lessons));

  return (
    <section aria-labelledby="course-title" className="bg-mist pb-12">
      <Container>
        <nav aria-label="Breadcrumb" className="pt-2">
          <ol className="flex flex-wrap items-center gap-2 text-sm text-muted">
            <li>
              <Link href="/" className="rounded-full hover:text-red">
                Home
              </Link>
            </li>
            <li aria-hidden>/</li>
            <li>
              <Link href="/courses" className="rounded-full hover:text-red">
                Courses
              </Link>
            </li>
            <li aria-hidden>/</li>
            <li aria-current="page" className="max-w-56 truncate font-medium text-ink">
              {course.title}
            </li>
          </ol>
        </nav>

        <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div>
            <p className="text-xs font-bold tracking-[0.14em] text-red-700">{course.code}</p>
            <h1 id="course-title" className="mt-3 max-w-3xl text-balance">
              {course.title}
            </h1>
            <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted">{course.shortDescription}</p>
            <div className="mt-5">
              <ShareRow title={course.title} path={`/courses/${course.slug}`} label="Share this course" />
            </div>
          </div>
          {course.thumbnailUrl && (
            <div className="overflow-hidden rounded-card border border-line bg-white shadow-soft">
              {/* eslint-disable-next-line @next/next/no-img-element -- served by our own image route at a fixed size */}
              <img
                src={course.thumbnailUrl}
                alt={`${course.title} course cover`}
                width={704}
                height={440}
                className="aspect-[16/10] w-full object-cover"
              />
            </div>
          )}
        </div>

        <div className="mt-6">
          <CourseFacts course={course} durationMinutes={lessonMinutes} />
        </div>

        <div id="enroll" className="mt-8 flex scroll-mt-24 flex-wrap items-start gap-6">
          {/* The enroll target depends on who is visiting. */}
          <Suspense fallback={<Skeleton className="h-19 w-36 rounded-full" />}>
            <EnrollCta course={course} />
          </Suspense>
          <Link
            href="/contact"
            className="mt-2 inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-semibold text-ink-700 underline decoration-red decoration-2 underline-offset-[6px] hover:text-red"
          >
            Ask a question
          </Link>
        </div>
      </Container>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Body                                                               */
/* ------------------------------------------------------------------ */

function CourseBody({ course }: { course: PublicCourseDetail }) {
  const lessonMinutes = totalMinutes(course.modules.flatMap((m) => m.lessons));
  const lessonCount = course.modules.reduce((sum, m) => sum + m.lessons.length, 0);
  const weeks = formatWeeks(course.durationWeeks);
  const overview = paragraphs(course.description || course.shortDescription);
  const divisionName = course.divisionName || course.divisionCode;
  const languageRequirement = course.languageRequirement?.trim() || "";

  return (
    <>
      <section aria-label="Course content" className="py-14 lg:py-20">
        <Container className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-16">
          <div className="max-w-3xl space-y-14">
            <section aria-labelledby="course-overview-title">
              <h2 id="course-overview-title">Overview</h2>
              <div className="mt-5 space-y-5 text-lg leading-relaxed text-ink-700">
                {overview.map((text, index) => (
                  <p key={index}>{text}</p>
                ))}
              </div>
            </section>

            {course.learningOutcomes.length > 0 && (
              <section aria-labelledby="course-outcomes-title">
                <h2 id="course-outcomes-title">What you will learn</h2>
                <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                  {course.learningOutcomes.map((outcome) => (
                    <li
                      key={outcome}
                      className="flex items-start gap-3 rounded-card border border-line bg-white p-4 leading-relaxed text-ink-700"
                    >
                      <span className="mt-1.5 size-2 shrink-0 rounded-full bg-red" aria-hidden />
                      {outcome}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section aria-labelledby="course-outline-title">
              <h2 id="course-outline-title">Course outline</h2>
              <p className="mt-3 text-sm text-muted">
                {course.modules.length} {course.modules.length === 1 ? "module" : "modules"} · {lessonCount}{" "}
                {lessonCount === 1 ? "lesson" : "lessons"}
                {lessonMinutes > 0 && ` · about ${formatMinutes(lessonMinutes)}`}
              </p>
              {course.modules.length > 0 ? (
                <ol className="mt-6 space-y-4">
                  {course.modules.map((module, index) => {
                    const minutes = formatMinutes(totalMinutes(module.lessons));
                    return (
                      <li key={module.id} className="rounded-card border border-line bg-white shadow-soft">
                        <div className="flex items-start gap-4 border-b border-line px-5 py-4">
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-red-50 font-sans text-sm font-bold tabular-nums text-red-700">
                            {index + 1}
                          </span>
                          <div className="min-w-0">
                            <h3 className="font-sans text-base font-semibold tracking-normal text-ink">
                              {module.title}
                            </h3>
                            <p className="mt-0.5 text-sm text-muted">
                              {module.lessons.length} {module.lessons.length === 1 ? "lesson" : "lessons"}
                              {minutes && ` · ${minutes}`}
                            </p>
                          </div>
                        </div>
                        <ul className="divide-y divide-line/70">
                          {module.lessons.map((lesson) => (
                            <LessonRow
                              key={lesson.id}
                              title={lesson.title}
                              typeLabel={LESSON_TYPE_LABEL[lesson.type] ?? lesson.type}
                              minutes={formatMinutes(lesson.durationMinutes)}
                            />
                          ))}
                        </ul>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="mt-5 rounded-card border border-dashed border-line bg-mist px-5 py-4 text-muted">
                  The lesson outline for this course is being prepared and will be published here.
                </p>
              )}
            </section>

            <section aria-labelledby="course-requirements-title">
              <h2 id="course-requirements-title">Before you enroll</h2>
              <dl className="mt-5 divide-y divide-line rounded-card border border-line bg-white">
                <div className="grid gap-1.5 px-5 py-4 sm:grid-cols-[11rem_1fr] sm:gap-4">
                  <dt className="font-semibold text-ink">Language requirement</dt>
                  <dd className="leading-relaxed text-ink-700">
                    {languageRequirement || "No specific language requirement is listed for this course."}
                  </dd>
                </div>
                <div className="grid gap-1.5 px-5 py-4 sm:grid-cols-[11rem_1fr] sm:gap-4">
                  <dt className="font-semibold text-ink">Prerequisites</dt>
                  <dd className="leading-relaxed text-ink-700">
                    {course.prerequisites.length > 0 ? (
                      <ul className="flex flex-wrap gap-2">
                        {course.prerequisites.map((prerequisite) => (
                          <li key={prerequisite.slug}>
                            <Link
                              href={`/courses/${prerequisite.slug}`}
                              className="inline-flex rounded-full border border-ink-400 bg-white px-3 py-1 font-medium text-ink-700 transition-colors hover:border-ink hover:text-ink"
                            >
                              {prerequisite.code}: {prerequisite.title}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      "No prerequisite courses are listed for this program."
                    )}
                  </dd>
                </div>
              </dl>
            </section>
          </div>

          {/* Facts */}
          <aside aria-labelledby="course-facts-title" className="lg:sticky lg:top-28 lg:self-start">
            <div className="rounded-panel border border-line bg-white p-6 shadow-soft">
              <h2 id="course-facts-title" className="font-sans text-base font-semibold tracking-normal text-ink">
                At a glance
              </h2>
              <dl className="mt-4 space-y-3 text-sm">
                <SummaryRow label="Price" value={formatPrice(course)} />
                <SummaryRow label="Level" value={LEVEL_LABEL[course.level] ?? course.level} />
                <SummaryRow label="Taught in" value={course.language} />
                {weeks && <SummaryRow label="Duration" value={weeks} />}
                <SummaryRow label="Division" value={<Badge variant="blue">{divisionName}</Badge>} />
                <SummaryRow
                  label="Open to"
                  value={course.crossDivisionEligible ? "Both divisions" : `${divisionName} only`}
                />
              </dl>
            </div>
            <p className="mt-6 text-center">
              <Link
                href="/courses"
                className="inline-flex items-center gap-2 rounded-full text-sm font-semibold text-ink-700 hover:text-red"
              >
                <ArrowLeft className="size-4" strokeWidth={2} aria-hidden />
                Back to all courses
              </Link>
            </p>
          </aside>
        </Container>
      </section>

      {/* Which divisions may enroll */}
      <section aria-label="Enrollment note" className="pb-20">
        <Container>
          {course.crossDivisionEligible ? (
            <Alert variant="info" title="Open to students of both divisions">
              This course accepts cross-division enrollment. If it is run by a division other than
              yours, you must meet its language requirement
              {languageRequirement ? ` (${languageRequirement})` : ""} and receive approval from a
              mentor or authorised academic staff before you are enrolled.{" "}
              <Link href="/divisions" className="underline underline-offset-4 hover:text-ink">
                How cross-division enrollment works
              </Link>
            </Alert>
          ) : (
            <Alert variant="info" title={`Run by the ${divisionName}`}>
              This course is open to students of the {divisionName}.{" "}
              <Link href="/divisions" className="underline underline-offset-4 hover:text-ink">
                About the two divisions
              </Link>
            </Alert>
          )}
        </Container>
      </section>
    </>
  );
}

function LessonRow({ title, typeLabel, minutes }: { title: string; typeLabel: string; minutes: string | null }) {
  return (
    <li className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
      <span className="min-w-0">
        <span className="font-medium text-ink">{title}</span>
        <span className="block text-xs text-muted">{typeLabel}</span>
      </span>
      {minutes && <span className="shrink-0 tabular-nums text-muted">{minutes}</span>}
    </li>
  );
}

function SummaryRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 text-right font-semibold text-ink">{value}</dd>
    </div>
  );
}

function CourseSkeleton() {
  return (
    <Container className="py-10" aria-busy>
      <div aria-hidden className="flex flex-col gap-4">
        <Skeleton className="h-4 w-56" />
        <Skeleton className="h-12 w-3/4" />
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-6 w-80" />
        <Skeleton className="h-12 w-36 rounded-full" />
      </div>
      <span className="sr-only">Loading course…</span>
    </Container>
  );
}
