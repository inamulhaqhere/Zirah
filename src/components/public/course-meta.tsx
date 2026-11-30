import type { ReactNode } from "react";
import { Clock, Globe, Languages } from "lucide-react";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { cn } from "@/components/ui/cn";
import type { CourseLevelValue, PublicCourseCard, PublicDivision } from "./data";
import { DIVISION_LABEL, LEVEL_LABEL, formatMinutes, formatPrice, formatWeeks } from "./format";

export function LevelBadge({ level, size = "md" }: { level: CourseLevelValue; size?: "sm" | "md" }) {
  return (
    <Badge variant="red" size={size}>
      {LEVEL_LABEL[level] ?? level}
    </Badge>
  );
}

export function DivisionBadge({ code, size = "md" }: { code: PublicCourseCard["divisionCode"]; size?: "sm" | "md" }) {
  return (
    <Badge variant="blue" size={size}>
      {DIVISION_LABEL[code] ?? code}
    </Badge>
  );
}

/** Free courses read as a clear "Free"; paid ones show the formatted amount. */
export function PriceBadge({ course, size = "md" }: { course: PublicCourseCard; size?: "sm" | "md" }) {
  const variant: BadgeVariant = course.price === 0 ? "green" : "neutral";
  return (
    <Badge variant={variant} size={size}>
      {formatPrice(course)}
    </Badge>
  );
}

/** Label + value pair for the compact fact rows on a course card. */
export function Fact({
  label,
  value,
  icon,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <dt className="flex items-center gap-1.5 text-xs font-medium text-muted">
        {icon}
        {label}
      </dt>
      <dd className="mt-0.5 truncate font-medium text-ink">{value}</dd>
    </div>
  );
}

export function LanguageIcon() {
  return <Languages className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden />;
}

export function DurationIcon() {
  return <Clock className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden />;
}

/** Chips used on the course detail page: level, division, language, duration, price. */
export function CourseFacts({ course, durationMinutes }: { course: PublicCourseCard; durationMinutes?: number | null }) {
  const weeks = formatWeeks(course.durationWeeks);
  const minutes = formatMinutes(durationMinutes ?? null);
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Course facts">
      <li>
        <LevelBadge level={course.level} />
      </li>
      <li>
        <DivisionBadge code={course.divisionCode} />
      </li>
      <li>
        <Badge>
          <Globe className="size-3.5" strokeWidth={1.75} aria-hidden />
          {course.language}
        </Badge>
      </li>
      {weeks && (
        <li>
          <Badge>
            <Clock className="size-3.5" strokeWidth={1.75} aria-hidden />
            {weeks}
          </Badge>
        </li>
      )}
      {minutes && (
        <li>
          <Badge>{minutes} of lessons</Badge>
        </li>
      )}
      <li>
        <PriceBadge course={course} />
      </li>
    </ul>
  );
}

/** Division name as stored in the database, with the code as a fallback. */
export function divisionName(division: Pick<PublicDivision, "code" | "name">): string {
  return division.name?.trim() || DIVISION_LABEL[division.code];
}
