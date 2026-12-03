// Admin announcements: one row broadcasts to every portal (and optionally the public site).
// A missing table (migration not yet applied) degrades to "no announcements" instead of a 500.
import { z } from "zod";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { ApiError, badRequest, notFound, ok, parseBody } from "@/lib/api/handler";
import { requirePermission, hasPermission } from "@/lib/rbac/guard";
import { audit, sanitizeSnapshot } from "@/lib/audit/index";
import { auditRequest, clientInfo } from "@/lib/api/request";
import { reportError } from "@/lib/observability/logger";

export const ANNOUNCEMENT_TONES = ["INFO", "SUCCESS", "WARNING", "CRITICAL"] as const;
export const ANNOUNCEMENT_AUDIENCES = ["ALL", "STUDENT", "MENTOR", "ADMIN"] as const;

export type AnnouncementRow = {
  id: string;
  title: string;
  body: string;
  tone: string;
  audience: string;
  href: string | null;
  pinned: boolean;
  isPublic: boolean;
  startsAt: string;
  endsAt: string | null;
  authorName: string | null;
  createdAt: string;
};

const createSchema = z.object({
  title: z.string().trim().min(3).max(140),
  body: z.string().trim().min(3).max(4000),
  tone: z.enum(ANNOUNCEMENT_TONES).default("INFO"),
  audience: z.enum(ANNOUNCEMENT_AUDIENCES).default("ALL"),
  href: z.string().trim().max(300).nullable().optional(),
  pinned: z.boolean().default(false),
  isPublic: z.boolean().default(false),
  startsAt: z.coerce.date().optional(),
  endsAt: z.coerce.date().nullable().optional(),
});

const updateSchema = createSchema.partial();

type RawRow = {
  id: string;
  title: string;
  body: string;
  tone: string;
  audience: string;
  href: string | null;
  pinned: boolean;
  isPublic: boolean;
  startsAt: Date;
  endsAt: Date | null;
  createdAt: Date;
  author?: { firstName: string; lastName: string } | null;
};

function toRow(row: RawRow): AnnouncementRow {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    tone: row.tone,
    audience: row.audience,
    href: row.href,
    pinned: row.pinned,
    isPublic: row.isPublic,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt ? row.endsAt.toISOString() : null,
    authorName: row.author ? `${row.author.firstName} ${row.author.lastName}`.trim() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

const liveWhere = (audience: string) => ({
  audience: { in: [audience, "ALL"] },
  startsAt: { lte: new Date() },
  OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }],
});

/** Live announcements for one portal audience. Failures (missing table) read as empty. */
export async function listLiveAnnouncements(audience: "STUDENT" | "MENTOR" | "ADMIN", take = 4): Promise<AnnouncementRow[]> {
  try {
    const rows = await prisma.announcement.findMany({
      where: liveWhere(audience),
      orderBy: [{ pinned: "desc" }, { startsAt: "desc" }],
      take,
      include: { author: { select: { firstName: true, lastName: true } } },
    });
    return rows.map(toRow);
  } catch (err) {
    reportError("announcements.live", err);
    return [];
  }
}

/** Public announcements for the marketing site banner. */
export async function listPublicAnnouncements(take = 2): Promise<AnnouncementRow[]> {
  try {
    const rows = await prisma.announcement.findMany({
      where: { ...liveWhere("ALL"), isPublic: true },
      orderBy: [{ pinned: "desc" }, { startsAt: "desc" }],
      take,
    });
    return rows.map(toRow);
  } catch (err) {
    reportError("announcements.public", err);
    return [];
  }
}

export async function listAdminAnnouncements() {
  await requirePermission("settings.manage");
  try {
    const rows = await prisma.announcement.findMany({
      orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
      take: 100,
      include: { author: { select: { firstName: true, lastName: true } } },
    });
    return rows.map(toRow);
  } catch (err) {
    reportError("announcements.adminList", err);
    return [];
  }
}

/** Turns "relation does not exist" into a message an admin can act on. */
function migrationHint(err: unknown): never {
  reportError("announcements.write", err);
  throw new ApiError(503, "migration_pending", "Announcements need the latest database migration. Ask the developer to apply pending migrations.");
}

export async function announcementsDispatch(method: string, req: NextRequest, path: string[]): Promise<Response> {
  const [id] = path;

  if (method === "GET" && !id) return ok(await listAdminAnnouncements());

  if (method === "POST" && !id) {
    const { user } = await requirePermission("settings.manage");
    const input = await parseBody(req, createSchema);
    const created = await prisma.announcement
      .create({
        data: {
        title: input.title,
        body: input.body,
        tone: input.tone,
        audience: input.audience,
        href: input.href || null,
        pinned: input.pinned,
        isPublic: input.isPublic,
        startsAt: input.startsAt ?? new Date(),
        endsAt: input.endsAt ?? null,
          authorId: user.id,
        },
      })
      .catch(migrationHint);
    await notifyAudience(created.audience, created.title, created.body, created.href);
    await audit(prisma, {
      actor: user,
      action: "announcement.created",
      entityType: "announcement",
      entityId: created.id,
      after: sanitizeSnapshot({ title: created.title, audience: created.audience, tone: created.tone }),
      request: auditRequest(clientInfo(req)),
    });
    return ok(toRow(created), 201);
  }

  if (!id) throw badRequest("Unsupported announcement request.");

  const existing = await prisma.announcement.findUnique({ where: { id } });
  if (!existing) throw notFound("Announcement not found.");

  if (method === "PATCH" || method === "PUT") {
    const { user } = await requirePermission("settings.manage");
    const input = await parseBody(req, updateSchema);
    const updated = await prisma.announcement.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.body !== undefined ? { body: input.body } : {}),
        ...(input.tone !== undefined ? { tone: input.tone } : {}),
        ...(input.audience !== undefined ? { audience: input.audience } : {}),
        ...(input.href !== undefined ? { href: input.href || null } : {}),
        ...(input.pinned !== undefined ? { pinned: input.pinned } : {}),
        ...(input.isPublic !== undefined ? { isPublic: input.isPublic } : {}),
        ...(input.startsAt !== undefined ? { startsAt: input.startsAt } : {}),
        ...(input.endsAt !== undefined ? { endsAt: input.endsAt } : {}),
      },
    }).catch(migrationHint);
    await audit(prisma, {
      actor: user,
      action: "announcement.updated",
      entityType: "announcement",
      entityId: id,
      before: sanitizeSnapshot({ title: existing.title, audience: existing.audience }),
      after: sanitizeSnapshot({ title: updated.title, audience: updated.audience }),
      request: auditRequest(clientInfo(req)),
    });
    return ok(toRow(updated));
  }

  if (method === "DELETE") {
    await requirePermission("settings.manage");
    await prisma.announcement.delete({ where: { id } }).catch(migrationHint);
    return ok({ id, deleted: true });
  }

  throw badRequest("Unsupported announcement request.");
}

/** A notification for every account the announcement targets, so the bell matches the banner. */
async function notifyAudience(audience: string, title: string, body: string, href: string | null): Promise<void> {
  try {
    const users = await prisma.user.findMany({
      where: { status: "ACTIVE", ...(audience === "ALL" ? {} : { roleKey: audience as never }) },
      select: { id: true },
      take: 5000,
    });
    await prisma.notification.createMany({
      data: users.map((u) => ({ userId: u.id, type: "ANNOUNCEMENT", title, body: body.slice(0, 400), href })),
    });
  } catch (err) {
    reportError("announcements.notify", err);
  }
}

/** Lets a staff page hide the "manage" link when the user cannot use it. */
export function canManageAnnouncements(user: Parameters<typeof hasPermission>[0]): boolean {
  return hasPermission(user, "settings.manage");
}
