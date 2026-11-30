import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ButtonLink, EmptyState } from "@/components/ui";
import { getNewestCourses, type PublicCourseCard } from "./data";
import { LevelIcon } from "./course-card";
import { LevelBadge } from "./course-meta";
import { formatPrice } from "./format";
import { ArrowLink, Container, Eyebrow, Section } from "./section";

/** Dark programme card from the brand reference. The whole card links to the course. */
export function ProgramCard({ course }: { course: PublicCourseCard }) {
  return (
    <Link
      href={`/courses/${course.slug}`}
      className="zirah-program-card group flex h-full flex-col p-6 focus-visible:outline-offset-4"
    >
      <span className="flex size-12 items-center justify-center rounded-full border border-white/15 bg-white/10">
        <LevelIcon level={course.level} className="size-6 text-white" />
      </span>

      <h3 className="mt-5 font-sans text-lg font-semibold leading-snug text-white">
        {course.title}
      </h3>
      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-white/70">{course.shortDescription}</p>

      <dl className="mt-5 space-y-1.5 text-sm">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-white/60">Level</dt>
          <dd>
            <LevelBadge level={course.level} size="sm" />
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-white/60">Language</dt>
          <dd className="font-medium text-white">{course.language}</dd>
        </div>
      </dl>

      <span className="mt-auto flex items-center justify-between gap-3 border-t border-white/15 pt-5">
        <span className="font-semibold tabular-nums text-white">{formatPrice(course)}</span>
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-400">
          Learn More
          <ArrowRight className="size-4" strokeWidth={2} aria-hidden />
        </span>
      </span>
    </Link>
  );
}

/** Home "Programs" section: the newest published courses on dark cards. */
export function ProgramsSection({ result }: { result: Awaited<ReturnType<typeof getNewestCourses>> }) {
  return (
    <Section tone="mist" aria-labelledby="home-programs-title">
      <Container>
        <div className="grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,2fr)] lg:gap-14">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <Eyebrow>OUR PROGRAMS</Eyebrow>
            <h2 id="home-programs-title" className="mt-4">
              Learn. Practice.
              <br />
              <span className="text-red">Get Ahead.</span>
            </h2>
            <p className="mt-5 max-w-sm text-lg leading-relaxed text-muted">
              Foundational to advanced programs, built around practice, feedback and real work.
            </p>
            <ButtonLink href="/courses" className="mt-8" rightIcon={<ArrowRight />}>
              Browse All Programs
            </ButtonLink>
          </div>

          <div className="min-w-0">
            {!result.available ? (
              <Unavailable />
            ) : result.items.length === 0 ? (
              <EmptyState
                as="h3"
                className="h-full min-h-64 border-white bg-white/70 shadow-none"
                title="New programs are on the way"
                description="No programs have been published yet. The full catalogue opens here as soon as they are."
                action={
                  <ArrowLink href="/courses">View all courses</ArrowLink>
                }
              />
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {result.items.map((course) => (
                  <li key={course.id}>
                    <ProgramCard course={course} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Container>
    </Section>
  );
}

function Unavailable() {
  return (
    <EmptyState
      as="h3"
      className="h-full min-h-64 bg-white/70 shadow-none"
      title="Programs cannot be shown right now"
      description="The course list is temporarily unavailable. Please try again in a few minutes."
      action={<ArrowLink href="/courses">Open the course catalogue</ArrowLink>}
    />
  );
}
