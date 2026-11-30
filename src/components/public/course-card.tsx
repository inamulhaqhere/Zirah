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
    <Card className="flex h-full flex-col">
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
          className="inline-flex items-center gap-1.5 rounded-full text-sm font-semibold text-red-700 hover:text-red"
        >
          View course
          <ArrowRight className="size-4" strokeWidth={2} aria-hidden />
        </Link>
      </CardFooter>
    </Card>
  );
}
