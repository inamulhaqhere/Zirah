// Public course catalogue: only PUBLISHED courses of active divisions, with published lessons only.
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { notFound } from "@/lib/api/handler";
import { courseThumbnailUrl } from "./course-images";
import { contains, omit, paging, type ListQuery } from "@/lib/api/request";
import type { publicCourseListShape } from "@/lib/validation/public";

const moduleSelect = { id: true, title: true, order: true, lessons: { where: { isPublished: true }, select: { id: true, title: true, type: true, durationMinutes: true, order: true }, orderBy: { order: "asc" } } } as const;
const courseSelect = {
  id: true,
  code: true,
  slug: true,
  title: true,
  shortDescription: true,
  description: true,
  level: true,
  language: true,
  languageRequirement: true,
  price: true,
  currency: true,
  durationWeeks: true,
  thumbnailKey: true,
  learningOutcomes: true,
  crossDivisionEligible: true,
  division: { select: { code: true } },
  modules: { select: moduleSelect, orderBy: { order: "asc" } },
} satisfies Prisma.CourseSelect;
/** Same fields without the module tree (list views do not need it). */
const listSelect = omit(courseSelect, ["modules"]);
type PublicListRow = Prisma.CourseGetPayload<{ select: typeof listSelect }>;

/** Covers are served by the public image route; null when the course has no image. */
const thumbnailUrl = (slug: string, key: string | null) => courseThumbnailUrl(slug, key);

const outcomes = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : []);

function listFields(c: PublicListRow) {
  return {
    id: c.id,
    code: c.code,
    slug: c.slug,
    title: c.title,
    shortDescription: c.shortDescription,
    level: c.level,
    language: c.language,
    languageRequirement: c.languageRequirement,
    price: Number(c.price),
    currency: c.currency,
    /** Derived, never stored: true when the course requires a payment. */
    isPaid: Number(c.price) > 0,
    durationWeeks: c.durationWeeks,
    divisionCode: c.division.code,
    thumbnailUrl: thumbnailUrl(c.slug, c.thumbnailKey),
    learningOutcomes: outcomes(c.learningOutcomes),
  };
}

export async function listPublishedCourses(q: ListQuery<typeof publicCourseListShape>) {
  const where: Prisma.CourseWhereInput = {
    status: "PUBLISHED",
    division: { isActive: true },
    ...(q.divisionCode ? { division: { code: q.divisionCode, isActive: true } } : {}),
    ...(q.level ? { level: q.level } : {}),
    ...(contains(q.q) ? { OR: [{ title: contains(q.q) }, { shortDescription: contains(q.q) }, { code: contains(q.q) }] } : {}),
  };
  const { skip, take, page, pageSize } = paging(q);
  const [rows, total] = await Promise.all([
    prisma.course.findMany({ where, select: listSelect, orderBy: [{ publishedAt: "desc" }, { title: "asc" }], skip, take }),
    prisma.course.count({ where }),
  ]);
  return { data: rows.map(listFields), total, page, pageSize };
}

export async function getPublishedCourse(slug: string) {
  const c = await prisma.course.findFirst({ where: { slug, status: "PUBLISHED", division: { isActive: true } }, select: courseSelect });
  if (!c) throw notFound("Course not found.");
  const prerequisites = await prisma.coursePrerequisite.findMany({
    where: { courseId: c.id, prerequisite: { status: "PUBLISHED" } },
    select: { prerequisite: { select: { id: true, slug: true, title: true, code: true } } },
  });
  const learningOutcomes = outcomes(c.learningOutcomes);
  return {
    ...listFields(c),
    description: c.description,
    prerequisites: prerequisites.map((p) => p.prerequisite),
    modules: c.modules.map(({ id, title, order, lessons }) => ({ id, title, order, lessons })),
    outcomes: learningOutcomes,
    crossDivisionEligible: c.crossDivisionEligible,
  };
}
