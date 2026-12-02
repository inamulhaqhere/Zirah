import Link from "next/link";
import { ArrowRight, Award, BookOpen, Check, ShieldCheck, Sprout, TrendingUp, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardFooter } from "@/components/ui/card";
import type { DivisionCode } from "@prisma/client";
import type { CourseLevelValue, PublicCourseCard } from "./data";
import { DIVISION_LABEL, formatPrice, formatWeeks } from "./format";
import { DivisionBadge, DurationIcon, Fact, LanguageIcon, LevelBadge } from "./course-meta";

/** One icon per level, so cards can be told apart at a glance. */
const LEVEL_ICON: Record<CourseLevelValue, LucideIcon> = {
  BEGINNER: Sprout,
  INTERMEDIATE: TrendingUp,
  ADVANCED: ShieldCheck,
  PROFESSIONAL: Award,
};

/** Each division keeps its own accent inside the default cover. */
const DIVISION_ACCENT: Record<DivisionCode, string> = {
  NATIONAL: "bg-red",
  INTERNATIONAL: "bg-ink-300",
};

export function LevelIcon({ level, className }: { level: CourseLevelValue; className?: string }) {
  const Icon = LEVEL_ICON[level] ?? Award;
  return <Icon className={className} strokeWidth={1.75} aria-hidden />;
}

/**
 * Cover shown until a course has an uploaded image: division label, course code
 * and level mark on the brand's dark surface, so no card is ever a bare text box.
 */
function DefaultCover({ course }: { course: PublicCourseCard }) {
  return (
    <div className="relative flex aspect-[16/9] w-full items-end justify-between overflow-hidden border-b border-line bg-ink-900 px-5 pb-4 pt-6">
      <LevelIcon
        level={course.level}
        className="pointer-events-none absolute -right-4 -top-4 size-32 text-white/[0.07]"
      />
      <div className="relative min-w-0 flex-1">
        <p className="truncate text-[0.65rem] font-bold tracking-[0.18em] text-white/60 uppercase">
          {DIVISION_LABEL[course.divisionCode] ?? course.divisionCode}
        </p>
        <p className="mt-1 truncate font-sans text-xl font-semibold tracking-tight text-white">{course.code}</p>
      </div>
      <span className="relative ml-auto shrink-0 pl-3 text-xs font-medium whitespace-nowrap text-white/70">
        {formatWeeks(course.durationWeeks) ?? ""}
      </span>
      <span aria-hidden className={`absolute inset-x-0 bottom-0 h-1 ${DIVISION_ACCENT[course.divisionCode] ?? "bg-red"}`} />
    </div>
  );
}

/**
 * Light course card of the public catalogue: cover, code, title, short
 * description, what the student will be able to do, size and price.
 */
export function CourseCard({ course }: { course: PublicCourseCard }) {
  const href = `/courses/${course.slug}`;
  const weeks = formatWeeks(course.durationWeeks);
  const outcomes = course.learningOutcomes.slice(0, 3);
  const size = [
    course.moduleCount > 0 ? `${course.moduleCount} ${course.moduleCount === 1 ? "module" : "modules"}` : null,
    course.lessonCount > 0 ? `${course.lessonCount} ${course.lessonCount === 1 ? "lesson" : "lessons"}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Card shadow="none" className="zirah-surface-raised flex h-full flex-col overflow-hidden">
      {course.thumbnailUrl ? (
        <div className="aspect-[16/9] w-full overflow-hidden border-b border-line bg-mist">
          {/* eslint-disable-next-line @next/next/no-img-element -- served by our own image route at a fixed size */}
          <img
            src={course.thumbnailUrl}
            alt=""
            width={640}
            height={360}
            loading="lazy"
            decoding="async"
            className="size-full object-cover"
          />
        </div>
      ) : (
        <DefaultCover course={course} />
      )}
      <CardBody className="flex flex-1 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold tracking-[0.14em] text-muted">{course.code}</span>
          <LevelBadge level={course.level} />
        </div>

        <h3 className="mt-3 font-sans text-lg font-semibold leading-snug text-ink">
          <Link href={href} className="rounded-card transition-colors hover:text-red">
            {course.title}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{course.shortDescription}</p>

        {outcomes.length > 0 && (
          <ul aria-label="What you will learn" className="mt-4 space-y-1.5 text-sm text-ink-700">
            {outcomes.map((outcome) => (
              <li key={outcome} className="flex gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-red" strokeWidth={2.5} aria-hidden />
                <span className="line-clamp-2">{outcome}</span>
              </li>
            ))}
          </ul>
        )}

        {size && (
          <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-muted">
            <BookOpen className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
            {size}
          </p>
        )}

        <dl className="mt-auto grid grid-cols-2 gap-x-4 gap-y-3 pt-5 text-sm">
          <Fact label="Language" value={course.language} icon={<LanguageIcon />} />
          <Fact label="Duration" value={weeks ?? "Not listed"} icon={<DurationIcon />} />
          <Fact label="Division" value={<DivisionBadge code={course.divisionCode} size="sm" />} className="col-span-2" />
        </dl>
      </CardBody>

      <CardFooter align="between">
        <span className="flex flex-col leading-tight">
          {course.price === 0 ? (
            <Badge variant="green">Free</Badge>
          ) : (
            <>
              <span className="text-lg font-semibold tabular-nums text-ink">{formatPrice(course)}</span>
              <span className="text-xs text-muted">one-time payment</span>
            </>
          )}
        </span>
        <Link
          href={href}
          aria-label={`View ${course.title}`}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full text-sm font-semibold text-red-700 underline-offset-4 hover:text-red hover:underline focus-visible:outline-offset-4"
        >
          View course
          <ArrowRight className="size-4" strokeWidth={2} aria-hidden />
        </Link>
      </CardFooter>
    </Card>
  );
}
