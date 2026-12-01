// Integration test for course covers against the real local database: the upload is driven through the
// admin service (session replaced by the fixture's super admin), then the image is read back through the
// public route, so the round trip is bytes in Postgres -> HTTP response, not a recorded call.
import { NextRequest } from "next/server";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/lib/rbac/guard";
import { errorOf } from "@/test/fixtures";

const auth = vi.hoisted(() => ({ user: null as unknown as SessionUser, requestedKeys: [] as string[] }));

vi.mock("@/lib/rbac/guard", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/rbac/guard")>();
  return {
    ...actual,
    requirePermission: async (key: string) => {
      auth.requestedKeys.push(key);
      return { token: "cover-test-session", user: auth.user };
    },
  };
});

const { ALL_PERMISSION_KEYS, roleHasPermission } = await import("@/lib/rbac/permissions");

const { saveCourseThumbnail, deleteCourseThumbnail, courseThumbnailUrl } = await import("@/lib/services/course-images");
const { coursesDispatch } = await import("@/lib/services/academic-admin");
const { GET: publicThumbnail } = await import("@/app/api/public/courses/[slug]/thumbnail/route");

const prisma = new PrismaClient();
const stamp = Date.now().toString(36);
const slug = `cover-test-${stamp}`;
let courseId = "";
let ownerId = "";

const png = (bytes: number) => new File([new Uint8Array(bytes)], "cover.png", { type: "image/png" });

const upload = (file: File) => {
  const form = new FormData();
  form.append("file", file);
  return new NextRequest(`http://localhost/api/courses/${courseId}/thumbnail`, { method: "POST", body: form });
};

const publicImage = (imageSlug: string) =>
  publicThumbnail(new Request(`http://localhost/api/public/courses/${imageSlug}/thumbnail`), { params: Promise.resolve({ slug: imageSlug }) });

beforeAll(async () => {
  const role = await prisma.role.findUniqueOrThrow({ where: { key: "SUPER_ADMIN" } });
  const owner = await prisma.user.create({
    data: { email: `cover-test-${stamp}@example.test`, passwordHash: "scrypt$integration-test$not-a-real-login", firstName: "Cover", lastName: "Test", roleId: role.id },
  });
  auth.user = { id: owner.id, roleKey: "SUPER_ADMIN", divisionIds: [], rolePermissionKeys: [], extraPermissionKeys: [] } as unknown as SessionUser;
  ownerId = owner.id;

  const division = await prisma.division.findFirstOrThrow();
  const course = await prisma.course.create({
    data: {
      divisionId: division.id,
      code: `COVER-${stamp.toUpperCase()}`,
      slug,
      title: "Cover test course",
      shortDescription: "Fixture course for the cover image test.",
      description: "Fixture course for the cover image test.",
      level: "BEGINNER",
      language: "English",
      createdById: owner.id,
    },
  });
  courseId = course.id;
});

afterAll(async () => {
  await prisma.auditLog.deleteMany({ where: { entityId: courseId } });
  await prisma.course.deleteMany({ where: { id: courseId } });
  await prisma.user.deleteMany({ where: { id: ownerId } });
  await prisma.$disconnect();
});

describe("course cover images", () => {
  it("stores the bytes in Postgres and serves them from the public route", async () => {
    const created = (await saveCourseThumbnail(upload(png(512)), courseId)) as Response;
    const body = (await created.json()) as { data: { thumbnailUrl: string; thumbnailKey: string } };

    expect(created.status).toBe(200);
    expect(ALL_PERMISSION_KEYS).toContain(auth.requestedKeys[0]);
    expect(roleHasPermission("ACADEMIC_MANAGER", auth.requestedKeys[0] as never)).toBe(true);
    expect(body.data.thumbnailUrl).toBe(courseThumbnailUrl(slug, body.data.thumbnailKey));

    const row = await prisma.courseThumbnail.findUniqueOrThrow({ where: { courseId } });
    expect(row.mimeType).toBe("image/png");
    expect(row.bytes.length).toBe(512);
    const course = await prisma.course.findUniqueOrThrow({ where: { id: courseId }, select: { thumbnailKey: true } });
    expect(course.thumbnailKey).toBe(body.data.thumbnailKey);

    const served = await publicImage(slug);
    expect(served.status).toBe(200);
    expect(served.headers.get("content-type")).toBe("image/png");
    expect(Buffer.from(await served.arrayBuffer())).toEqual(Buffer.from(row.bytes));

    const detail = (await coursesDispatch("GET", new NextRequest(`http://localhost/api/courses/${courseId}`), [courseId])) as Response;
    const detailBody = (await detail.json()) as { data: { thumbnailUrl: string | null } };
    expect(detailBody.data.thumbnailUrl).toBe(body.data.thumbnailUrl);
  });

  it("rejects a file that is not an allowed image type and keeps the stored cover", async () => {
    const text = new File(["not an image"], "cover.txt", { type: "text/plain" });
    const err = await errorOf(() => saveCourseThumbnail(upload(text), courseId));
    expect(err?.status).toBe(400);
    expect(await prisma.courseThumbnail.count({ where: { courseId } })).toBe(1);
  });

  it("rejects a cover larger than 3 MB", async () => {
    const err = await errorOf(() => saveCourseThumbnail(upload(png(3 * 1024 * 1024 + 1)), courseId));
    expect(err?.status).toBe(400);
    expect(await prisma.courseThumbnail.count({ where: { courseId } })).toBe(1);
  });

  it("removes the cover and the public route returns 404", async () => {
    const removed = (await deleteCourseThumbnail(new NextRequest(`http://localhost/api/courses/${courseId}/thumbnail`, { method: "DELETE" }), courseId)) as Response;
    expect(removed.status).toBe(200);
    expect(await prisma.courseThumbnail.count({ where: { courseId } })).toBe(0);
    expect((await prisma.course.findUniqueOrThrow({ where: { id: courseId } })).thumbnailKey).toBeNull();
    expect((await publicImage(slug)).status).toBe(404);
  });
});
