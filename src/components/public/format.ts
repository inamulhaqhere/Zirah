import type { DivisionCode } from "@prisma/client";
import type { CourseLevelValue, PublicCourseCard } from "./data";

/* ------------------------------------------------------------------ */
/*  Labels                                                             */
/* ------------------------------------------------------------------ */

export const LEVEL_LABEL: Record<CourseLevelValue, string> = {
  BEGINNER: "Beginner",
  INTERMEDIATE: "Intermediate",
  ADVANCED: "Advanced",
  PROFESSIONAL: "Professional",
};

export const DIVISION_LABEL: Record<DivisionCode, string> = {
  NATIONAL: "National Division",
  INTERNATIONAL: "International Division",
};

export const LESSON_TYPE_LABEL: Record<string, string> = {
  READING: "Reading",
  VIDEO: "Video lesson",
  LIVE: "Live session",
  LAB: "Lab",
  QUIZ: "Quiz",
};

export const LEVELS: { value: CourseLevelValue; label: string }[] = [
  { value: "BEGINNER", label: "Beginner" },
  { value: "INTERMEDIATE", label: "Intermediate" },
  { value: "ADVANCED", label: "Advanced" },
  { value: "PROFESSIONAL", label: "Professional" },
];

export const DIVISIONS: { value: DivisionCode; label: string }[] = [
  { value: "NATIONAL", label: "National" },
  { value: "INTERNATIONAL", label: "International" },
];

/** Reads a URL filter value, returning `null` for anything that is not a valid value. */
export function oneOf<T extends string>(value: string | string[] | undefined, allowed: readonly T[]): T | null {
  const v = typeof value === "string" ? value : Array.isArray(value) ? value[0] : undefined;
  return v && (allowed as readonly string[]).includes(v) ? (v as T) : null;
}

/* ------------------------------------------------------------------ */
/*  Formatting                                                         */
/* ------------------------------------------------------------------ */

/** "Free" for a zero price, otherwise an amount in the course currency. */
export function formatPrice(course: Pick<PublicCourseCard, "price" | "currency">): string {
  if (course.price === 0) return "Free";
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: course.currency,
      minimumFractionDigits: Number.isInteger(course.price) ? 0 : 2,
      maximumFractionDigits: Number.isInteger(course.price) ? 0 : 2,
    }).format(course.price);
  } catch {
    // Unknown or missing ISO currency code: fall back to a plain amount.
    return `${course.currency} ${course.price.toLocaleString("en-US")}`;
  }
}

export function formatWeeks(weeks: number | null): string | null {
  if (!weeks || weeks <= 0) return null;
  return `${weeks} ${weeks === 1 ? "week" : "weeks"}`;
}

export function formatMinutes(minutes: number | null): string | null {
  if (!minutes || minutes <= 0) return null;
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `${hours} h${rest ? ` ${rest} min` : ""}`;
}

/** Total lesson minutes of a list of lessons. */
export function totalMinutes(items: { durationMinutes: number | null }[]): number {
  return items.reduce((sum, item) => sum + (item.durationMinutes ?? 0), 0);
}

/** Splits stored plain text into paragraphs on blank lines. */
export function paragraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export function labelOfLevel(level: CourseLevelValue): string {
  return LEVEL_LABEL[level] ?? level;
}
