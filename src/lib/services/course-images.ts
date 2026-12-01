// Course cover images. Stored in Postgres so they survive redeploys on serverless hosting, served publicly by slug.
import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { ok, notFound, badRequest } from "@/lib/api/handler";
import { requirePermission, assertDivisionAccess } from "@/lib/rbac/guard";
import { audit } from "@/lib/audit";

const MAX_BYTES = 3 * 1024 * 1024;
const ALLOWED = new Set(["image/png", "image/jpeg", "image/webp"]);

/** Cached public URL of a course cover; `key` busts the cache when the image is replaced. */
export function courseThumbnailUrl(slug: string, key: string | null | undefined): string | null {
  return key ? `/api/public/courses/${encodeURIComponent(slug)}/thumbnail?v=${encodeURIComponent(key)}` : null;
}

export async function getCourseThumbnail(slug: string) {
  const course = await prisma.course.findUnique({ where: { slug }, select: { thumbnailKey: true, thumbnail: { select: { bytes: true, mimeType: true, updatedAt: true } } } });
  if (!course?.thumbnail) return null;
  return { bytes: Buffer.from(course.thumbnail.bytes), mimeType: course.thumbnail.mimeType, etag: course.thumbnailKey ?? course.thumbnail.updatedAt.toISOString() };
}

export async function saveCourseThumbnail(req: NextRequest, courseId: string) {
  const { user } = await requirePermission("courses.update");
  const course = await prisma.course.findUnique({ where: { id: courseId }, select: { id: true, slug: true, divisionId: true } });
  if (!course) throw notFound("Course not found.");
  assertDivisionAccess(user, course.divisionId);

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw badRequest("Attach an image.");
  if (!ALLOWED.has(file.type)) throw badRequest("Use a PNG, JPEG or WebP image.");
  if (file.size > MAX_BYTES) throw badRequest("Cover images are limited to 3 MB.");

  const bytes = Buffer.from(await file.arrayBuffer());
  const key = createHash("sha256").update(bytes).digest("hex").slice(0, 16);
  await prisma.$transaction([
    prisma.courseThumbnail.upsert({
      where: { courseId },
      create: { courseId, mimeType: file.type, bytes },
      update: { mimeType: file.type, bytes },
    }),
    prisma.course.update({ where: { id: courseId }, data: { thumbnailKey: key } }),
  ]);
  await audit(prisma, { actor: user, action: "course.thumbnail", entityType: "Course", entityId: courseId, divisionId: course.divisionId, after: { thumbnailKey: key, mimeType: file.type, sizeBytes: file.size }, request: req });
  return ok({ thumbnailUrl: courseThumbnailUrl(course.slug, key), thumbnailKey: key });
}

export async function deleteCourseThumbnail(req: NextRequest, courseId: string) {
  const { user } = await requirePermission("courses.update");
  const course = await prisma.course.findUnique({ where: { id: courseId }, select: { id: true, divisionId: true } });
  if (!course) throw notFound("Course not found.");
  assertDivisionAccess(user, course.divisionId);
  await prisma.$transaction([
    prisma.courseThumbnail.deleteMany({ where: { courseId } }),
    prisma.course.update({ where: { id: courseId }, data: { thumbnailKey: null } }),
  ]);
  await audit(prisma, { actor: user, action: "course.thumbnail.remove", entityType: "Course", entityId: courseId, divisionId: course.divisionId, request: req });
  return ok({ thumbnailUrl: null });
}
