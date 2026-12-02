// Tutorials written in the admin console and read on the public site. Drafts never render publicly.
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { notFound } from "@/lib/api/handler";
import type { SessionUser } from "@/lib/auth/session";
import { audit, sanitizeSnapshot } from "@/lib/audit/index";
import { auditRequest, type ClientInfo } from "@/lib/api/request";
import type { tutorialBlockSchema, tutorialCreateSchema, tutorialUpdateSchema } from "@/lib/validation/admin";

export type TutorialBlock = z.infer<typeof tutorialBlockSchema>;
export type TutorialCreateInput = z.infer<typeof tutorialCreateSchema>;
export type TutorialUpdateInput = z.infer<typeof tutorialUpdateSchema>;

export const TUTORIAL_PAGE_SIZE = 12;

function bodyOf(value: Prisma.JsonValue): TutorialBlock[] {
  return Array.isArray(value) ? (value as unknown as TutorialBlock[]) : [];
}

export function tutorialBlocks(tutorial: { body: Prisma.JsonValue }): TutorialBlock[] {
  return bodyOf(tutorial.body);
}

/** Reading time in minutes, at roughly 200 words plus 40 words per code line. */
export function readingMinutes(blocks: TutorialBlock[]): number {
  const words = blocks.reduce((total, block) => {
    if (block.type === "paragraph" || block.type === "heading" || block.type === "callout") {
      return total + block.text.split(/\s+/).filter(Boolean).length;
    }
    if (block.type === "list") return total + block.items.join(" ").split(/\s+/).filter(Boolean).length;
    if (block.type === "code") return total + block.code.split("\n").length * 6;
    return total;
  }, 0);
  return Math.max(1, Math.round(words / 200));
}

/** Public list: published only, newest first, optionally narrowed by tag or a search term. */
export async function listPublishedTutorials(options: { tag?: string; q?: string; take?: number } = {}) {
  const q = options.q?.trim();
  return prisma.tutorial.findMany({
    where: {
      status: "PUBLISHED",
      publishedAt: { not: null },
      ...(options.tag ? { tags: { has: options.tag } } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              { excerpt: { contains: q, mode: "insensitive" } },
              { tags: { has: q.toLowerCase() } },
            ],
          }
        : {}),
    },
    orderBy: { publishedAt: "desc" },
    take: options.take,
    select: { id: true, slug: true, title: true, excerpt: true, coverAssetId: true, division: true, tags: true, publishedAt: true, authorName: true, body: true },
  });
}

/** Every tag used by a published tutorial, with how many posts carry it. */
export async function publishedTutorialTags() {
  const rows = await prisma.tutorial.findMany({
    where: { status: "PUBLISHED", publishedAt: { not: null } },
    select: { tags: true },
  });
  const counts = new Map<string, number>();
  for (const row of rows) for (const tag of row.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([tag, count]) => ({ tag, count }));
}

export async function getPublishedTutorial(slug: string) {
  const tutorial = await prisma.tutorial.findFirst({ where: { slug, status: "PUBLISHED", publishedAt: { not: null } } });
  if (!tutorial) throw notFound("That tutorial is not available.");
  return tutorial;
}

/** Previous and next published tutorial around the given publish date. */
export async function tutorialNeighbours(tutorial: { id: string; publishedAt: Date | null }) {
  if (!tutorial.publishedAt) return { previous: null, next: null };
  const [previous, next] = await Promise.all([
    prisma.tutorial.findFirst({
      where: { status: "PUBLISHED", publishedAt: { lt: tutorial.publishedAt, not: null } },
      orderBy: { publishedAt: "desc" },
      select: { slug: true, title: true },
    }),
    prisma.tutorial.findFirst({
      where: { status: "PUBLISHED", publishedAt: { gt: tutorial.publishedAt, not: null } },
      orderBy: { publishedAt: "asc" },
      select: { slug: true, title: true },
    }),
  ]);
  return { previous, next };
}

/** Admin list: every tutorial with its status, newest edit first. */
export async function listTutorials(options: { status?: string; q?: string; page?: number } = {}) {
  const page = Math.max(1, options.page ?? 1);
  const q = options.q?.trim();
  const where: Prisma.TutorialWhereInput = {
    ...(options.status === "DRAFT" || options.status === "PUBLISHED" ? { status: options.status } : {}),
    ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { slug: { contains: q, mode: "insensitive" } }] } : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.tutorial.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * TUTORIAL_PAGE_SIZE,
      take: TUTORIAL_PAGE_SIZE,
      select: { id: true, slug: true, title: true, excerpt: true, status: true, tags: true, authorName: true, publishedAt: true, updatedAt: true, coverAssetId: true },
    }),
    prisma.tutorial.count({ where }),
  ]);
  return { rows, total, page, pageSize: TUTORIAL_PAGE_SIZE };
}

export async function getTutorial(id: string) {
  const tutorial = await prisma.tutorial.findUnique({ where: { id } });
  if (!tutorial) throw notFound("Tutorial not found.");
  return tutorial;
}

export async function createTutorial(actor: SessionUser, input: TutorialCreateInput, info: ClientInfo) {
  const status = input.status ?? "DRAFT";
  return prisma.$transaction(async (t) => {
    const created = await t.tutorial.create({
      data: {
        slug: input.slug,
        title: input.title,
        excerpt: input.excerpt,
        coverAssetId: input.coverAssetId ?? null,
        division: input.division ?? null,
        tags: input.tags ?? [],
        body: input.body as unknown as Prisma.InputJsonValue,
        status,
        authorId: actor.id,
        authorName: `${actor.firstName} ${actor.lastName}`.trim(),
        publishedAt: status === "PUBLISHED" ? new Date() : null,
      },
    });
    await audit(t, {
      actor,
      action: "tutorial.created",
      entityType: "tutorial",
      entityId: created.id,
      after: sanitizeSnapshot({ id: created.id, slug: created.slug, title: created.title, status: created.status }),
      request: auditRequest(info),
    });
    return created;
  });
}

export async function updateTutorial(actor: SessionUser, id: string, input: TutorialUpdateInput, info: ClientInfo) {
  const before = await prisma.tutorial.findUnique({ where: { id } });
  if (!before) throw notFound("Tutorial not found.");

  const nextStatus = input.status ?? before.status;
  const publishedAt =
    nextStatus === "PUBLISHED" ? (before.publishedAt ?? new Date()) : null;

  return prisma.$transaction(async (t) => {
    const updated = await t.tutorial.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.slug !== undefined ? { slug: input.slug } : {}),
        ...(input.excerpt !== undefined ? { excerpt: input.excerpt } : {}),
        ...(input.coverAssetId !== undefined ? { coverAssetId: input.coverAssetId ?? null } : {}),
        ...(input.division !== undefined ? { division: input.division ?? null } : {}),
        ...(input.tags !== undefined ? { tags: input.tags } : {}),
        ...(input.body !== undefined ? { body: input.body as unknown as Prisma.InputJsonValue } : {}),
        status: nextStatus,
        publishedAt,
      },
    });
    await audit(t, {
      actor,
      action: nextStatus !== before.status ? `tutorial.${nextStatus.toLowerCase()}` : "tutorial.updated",
      entityType: "tutorial",
      entityId: id,
      before: sanitizeSnapshot({ title: before.title, status: before.status }),
      after: sanitizeSnapshot({ title: updated.title, status: updated.status }),
      request: auditRequest(info),
    });
    return updated;
  });
}

export async function deleteTutorial(actor: SessionUser, id: string, info: ClientInfo) {
  const before = await prisma.tutorial.findUnique({ where: { id } });
  if (!before) throw notFound("Tutorial not found.");
  await prisma.$transaction(async (t) => {
    await t.tutorial.delete({ where: { id } });
    await audit(t, {
      actor,
      action: "tutorial.deleted",
      entityType: "tutorial",
      entityId: id,
      before: sanitizeSnapshot({ title: before.title, slug: before.slug }),
      request: auditRequest(info),
    });
  });
}
