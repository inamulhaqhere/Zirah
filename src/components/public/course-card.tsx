import Link from "next/link";
import { ArrowRight, Award, ShieldCheck, Sprout, TrendingUp, type LucideIcon } from "lucide-react";
import { Card, CardBody, CardFooter } from "@/components/ui/card";
import type { CourseLevelValue, PublicCourseCard } from "./data";
import { formatPrice, formatWeeks } from "./format";
import { DivisionBadge, DurationIcon, Fact, LanguageIcon, LevelBadge } from "./course-meta";

/** One icon per level, so cards can be told apart at a glance. */
const LEVEL_ICON: Record<CourseLevelValue, LucideIcon> = {
  BEGINNER: Sprout,
  INTERMEDIATE: TrendingUp,
  ADVANCED: ShieldCheck,
  PROFESSIONAL: Award,
};

export function LevelIcon({ level, className }: { level: CourseLevelValue; className?: string }) {
  const Icon = LEVEL_ICON[level] ?? Award;
  return <Icon className={className} strokeWidth={1.75} aria-hidden />;
}

/**
 * Light course card of the public catalogue: code, title, short description,
 * level, language, duration, division and price.
 */
export function CourseCard({ course }: { course: PublicCourseCard }) {
  const href = `/courses/${course.slug}`;
  const weeks = formatWeeks(course.durationWeeks);

  return (
    <Card shadow="none" className="zirah-surface-raised flex h-full flex-col overflow-hidden">
      {course.thumbnailUrl && (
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
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted">{course.shortDescription}</p>

        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
          <Fact label="Language" value={course.language} icon={<LanguageIcon />} />
          <Fact label="Duration" value={weeks ?? "Not listed"} icon={<DurationIcon />} />
          <Fact label="Division" value={<DivisionBadge code={course.divisionCode} size="sm" />} className="col-span-2" />
        </dl>
      </CardBody>

      <CardFooter align="between">
        <span className="text-lg font-semibold tabular-nums text-ink">{formatPrice(course)}</span>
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
