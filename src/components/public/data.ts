/**
 * Read-only data for the public website.
 *
 * Only PUBLISHED courses of active divisions are ever read here, and nothing
 * depends on the visitor: every reader sees the same data, so each query is
 * cached for a short time (`minutes`: revalidated after 1 minute, kept for
 * up to an hour). The API and the portals stay the source of truth.
 *
 * A failed query never throws: the caller gets an empty result together with
 * `available: false` and shows an honest "temporarily unavailable" state.
 */
import { cacheLife } from "next/cache";
import type { CourseLevel, DivisionCode, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { courseThumbnailUrl } from "@/lib/services/course-images";

/* ------------------------------------------------------------------ */
/*  Shapes                                                             */
/* ------------------------------------------------------------------ */

export type CourseLevelValue = `${CourseLevel}`;

export interface PublicDivision {
  code: DivisionCode;
  name: string;
  description: string | null;
  languageRequirement: string | null;
}

export interface PublicCourseCard {
  id: string;
  slug: string;
  code: string;
  title: string;
  shortDescription: string;
  level: CourseLevel;
  language: string;
  languageRequirement: string | null;
  /** Price as a plain number (the DB stores a decimal). 0 = free. */
  price: number;
  currency: string;
  durationWeeks: number | null;
  divisionCode: DivisionCode;
  divisionName: string;
  /** Public cover image, or null while the course has none (cards render a designed division cover). */
  thumbnailUrl: string | null;
  /** Learning outcomes stored on the course; the card shows the first few. */
  learningOutcomes: string[];
  /** Modules that have at least one published lesson. */
  moduleCount: number;
  /** Published lessons across all modules. */
  lessonCount: number;
}

export interface PublicCourseOutlineLesson {
  id: string;
  title: string;
  type: string;
  durationMinutes: number | null;
}

export interface PublicCourseOutlineModule {
  id: string;
  title: string;
  lessons: PublicCourseOutlineLesson[];
}

export interface PublicCourseDetail extends PublicCourseCard {
  description: string;
  learningOutcomes: string[];
  prerequisites: { slug: string; title: string; code: string }[];
  modules: PublicCourseOutlineModule[];
  /** Open to students of both divisions (subject to language + approval). */
  crossDivisionEligible: boolean;
}

export interface CourseListFilters {
  division?: DivisionCode | null;
  level?: CourseLevel | null;
  q?: string | null;
  sort?: CourseSort | null;
}

/** Catalogue orderings offered in the public course list. */
export const COURSE_SORTS = ["newest", "price-asc", "price-desc", "shortest"] as const;
export type CourseSort = (typeof COURSE_SORTS)[number];

const SORT_ORDER = {
  newest: [{ publishedAt: "desc" as const }, { title: "asc" as const }],
  "price-asc": [{ price: "asc" as const }, { title: "asc" as const }],
  "price-desc": [{ price: "desc" as const }, { title: "asc" as const }],
  shortest: [{ durationWeeks: "asc" as const }, { title: "asc" as const }],
};

/** Result of a query that may fail (database unreachable): `items` is empty when `available` is false. */
export type QueryResult<T> = { items: T[]; available: boolean };

function unavailable<T>(what: string, error: unknown): QueryResult<T> {
  console.error(`[public] ${what} is unavailable:`, error instanceof Error ? error.message : error);
  return { items: [], available: false };
}

const divisionSelect = { code: true, name: true } as const;

const cardSelect = {
  id: true,
  slug: true,
  code: true,
  title: true,
  shortDescription: true,
  level: true,
  language: true,
  languageRequirement: true,
  price: true,
  currency: true,
  durationWeeks: true,
  thumbnailKey: true,
  learningOutcomes: true,
  division: { select: divisionSelect },
  modules: { select: { id: true, lessons: { where: { isPublished: true }, select: { id: true } } } },
} as const;

type CardRow = Prisma.CourseGetPayload<{ select: typeof cardSelect }>;

function toCard(c: CardRow): PublicCourseCard {
  const lessonCount = c.modules.reduce((sum, m) => sum + m.lessons.length, 0);
  return {
    id: c.id,
    slug: c.slug,
    code: c.code,
    title: c.title,
    shortDescription: c.shortDescription,
    level: c.level,
    language: c.language,
    languageRequirement: c.languageRequirement,
    price: Number(c.price),
    currency: c.currency,
    durationWeeks: c.durationWeeks,
    divisionCode: c.division.code,
    divisionName: c.division.name,
    thumbnailUrl: courseThumbnailUrl(c.slug, c.thumbnailKey),
    learningOutcomes: stringList(c.learningOutcomes),
    moduleCount: c.modules.filter((m) => m.lessons.length > 0).length,
    lessonCount,
  };
}

const stringList = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === "string" && v.trim() !== "") : [];

/* ------------------------------------------------------------------ */
/*  Queries                                                            */
/* ------------------------------------------------------------------ */

/** Active divisions with their public description and language requirement. */
export async function getDivisions(): Promise<QueryResult<PublicDivision>> {
  "use cache";
  cacheLife("minutes");
  try {
    const rows = await prisma.division.findMany({
      where: { isActive: true },
      select: { code: true, name: true, description: true, languageRequirement: true },
      orderBy: { code: "asc" },
    });
    return { items: rows, available: true };
  } catch (error) {
    return unavailable("the division list", error);
  }
}

/** The most recently published courses (for the home page). */
export async function getNewestCourses(limit = 4): Promise<QueryResult<PublicCourseCard>> {
  "use cache";
  cacheLife("minutes");
  try {
    const rows = await prisma.course.findMany({
      where: { status: "PUBLISHED", division: { isActive: true } },
      select: cardSelect,
      orderBy: [{ publishedAt: "desc" }, { title: "asc" }],
      take: limit,
    });
    return { items: rows.map(toCard), available: true };
  } catch (error) {
    return unavailable("the newest courses", error);
  }
}

/** Published courses matching the catalogue filters, newest first. */
export async function getCourseList(filters: CourseListFilters = {}): Promise<QueryResult<PublicCourseCard>> {
  "use cache";
  cacheLife("minutes");
  const q = filters.q?.trim();
  const where = {
    status: "PUBLISHED" as const,
    ...(filters.division ? { division: { code: filters.division, isActive: true } } : { division: { isActive: true } }),
    ...(filters.level ? { level: filters.level } : {}),
    ...(q
      ? { OR: [{ title: { contains: q, mode: "insensitive" as const } }, { shortDescription: { contains: q, mode: "insensitive" as const } }, { code: { contains: q, mode: "insensitive" as const } }] }
      : {}),
  };
  try {
    const orderBy = SORT_ORDER[filters.sort ?? "newest"];
    const rows = await prisma.course.findMany({ where, select: cardSelect, orderBy });
    return { items: rows.map(toCard), available: true };
  } catch (error) {
    return unavailable("the course catalogue", error);
  }
}

/** One published course with its outline. `items[0]` is the course, absent when the slug is not published. */
export async function getCourse(slug: string): Promise<QueryResult<PublicCourseDetail>> {
  "use cache";
  cacheLife("minutes");
  try {
    const c = await prisma.course.findFirst({
      where: { slug, status: "PUBLISHED", division: { isActive: true } },
      select: {
        ...cardSelect,
        description: true,
        learningOutcomes: true,
        crossDivisionEligible: true,
        modules: {
          orderBy: { order: "asc" },
          select: {
            id: true,
            title: true,
            lessons: {
              where: { isPublished: true },
              orderBy: { order: "asc" },
              select: { id: true, title: true, type: true, durationMinutes: true },
            },
          },
        },
      },
    });
    if (!c) return { items: [], available: true };

    const prerequisites = await prisma.coursePrerequisite.findMany({
      where: { courseId: c.id, prerequisite: { status: "PUBLISHED" } },
      select: { prerequisite: { select: { slug: true, title: true, code: true } } },
      orderBy: { prerequisite: { title: "asc" } },
    });

    // Modules without a published lesson are still being prepared; leave them out.
    const modules = c.modules.filter((m) => m.lessons.length > 0);

    return {
      items: [
        {
          ...toCard(c),
          description: c.description,
          learningOutcomes: stringList(c.learningOutcomes),
          prerequisites: prerequisites.map((p) => p.prerequisite),
          modules,
          crossDivisionEligible: c.crossDivisionEligible,
        },
      ],
      available: true,
    };
  } catch (error) {
    return unavailable("the course page", error);
  }
}

/** The calendar year, refreshed once a day (for the copyright line). */
export async function getCurrentYear(): Promise<number> {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}
