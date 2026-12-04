import Link from "next/link";
import { ArrowRight, Clock, Layers } from "lucide-react";
import { ButtonLink, EmptyState } from "@/components/ui";
import { cn } from "@/components/ui/cn";
import { getNewestCourses, type PublicCourseCard } from "./data";
import { LEVEL_LABEL, formatPrice, formatWeeks } from "./format";
import { ArrowLink, Container, Eyebrow, Section } from "./section";

/** Thin top stripe so the two divisions read apart before the label is read. */
const DIVISION_STRIPE: Record<string, string> = {
  NATIONAL: "bg-red",
  INTERNATIONAL: "bg-info-500",
};

/** Badge-sized division name; the full label does not fit on a card this narrow. */
const DIVISION_SHORT: Record<string, string> = {
  NATIONAL: "National",
  INTERNATIONAL: "International",
};

/** Dark programme card from the brand reference. The whole card links to the course. */
export function ProgramCard({ course }: { course: PublicCourseCard }) {
  const weeks = formatWeeks(course.durationWeeks);
  const lessons = course.lessonCount > 0 ? `${course.lessonCount} lessons` : null;

  return (
    <Link
      href={`/courses/${course.slug}`}
      className="zirah-program-card group relative flex h-full flex-col overflow-hidden p-5 focus-visible:outline-offset-4"
    >
      <span
        aria-hidden
        className={cn("absolute inset-x-0 top-0 h-[3px]", DIVISION_STRIPE[course.divisionCode] ?? "bg-red")}
      />
      <div className="relative flex flex-wrap items-center gap-1.5">
        <span className="rounded-full border border-white/15 bg-white/[0.08] px-2 py-0.5 text-[0.7rem] font-semibold text-white/75">
          {DIVISION_SHORT[course.divisionCode] ?? course.divisionCode}
        </span>
        <span className="rounded-full border border-red-400/40 bg-red/15 px-2 py-0.5 text-[0.7rem] font-semibold text-red-300">
          {LEVEL_LABEL[course.level] ?? course.level}
        </span>
      </div>

      <h3 className="relative mt-4 line-clamp-2 min-h-[2.9rem] font-sans text-[1.05rem] leading-[1.35] font-semibold text-white">
        {course.title}
      </h3>
      <p className="relative mt-2 line-clamp-3 min-h-[3.4rem] text-[0.85rem] leading-relaxed text-white/65">{course.shortDescription}</p>

      <dl className="relative mt-auto border-t border-white/10 pt-3 text-[0.8rem]">
        {weeks && (
          <div className="flex items-center justify-between gap-3 py-1">
            <dt className="flex items-center gap-1.5 text-white/50">
              <Clock className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
              Duration
            </dt>
            <dd className="truncate font-medium text-white">{weeks}</dd>
          </div>
        )}
        {lessons && (
          <div className="flex items-center justify-between gap-3 py-1">
            <dt className="flex items-center gap-1.5 text-white/50">
              <Layers className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
              Lessons
            </dt>
            <dd className="truncate font-medium text-white">{lessons}</dd>
          </div>
        )}
        <div className="flex items-center justify-between gap-3 py-1">
          <dt className="shrink-0 text-white/50">Language</dt>
          <dd className="text-right font-medium text-balance text-white">{course.language}</dd>
        </div>
      </dl>

      <span className="relative flex items-end justify-between gap-3 border-t border-white/10 pt-4">
        <span className="min-w-0">
          <span className="block font-sans text-base font-semibold tabular-nums whitespace-nowrap text-white">
            {formatPrice(course)}
          </span>
          <span className="mt-0.5 block text-[0.7rem] whitespace-nowrap text-white/45">
            {course.price === 0 ? "No fee" : "one-time"}
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-[0.8rem] font-semibold whitespace-nowrap text-white transition-colors group-hover:border-red-400/60 group-hover:bg-red/20">
          View
          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" strokeWidth={2.25} aria-hidden />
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
              <ul className="grid gap-4 sm:grid-cols-2">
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
