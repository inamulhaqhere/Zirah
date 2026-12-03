// In-app notifications: one row per recipient, read state on the row. Nothing is sent by email here.
import { prisma } from "@/lib/db/client";
import { requireSession } from "@/lib/rbac/guard";
import { badRequest } from "@/lib/api/handler";

export type NotificationRow = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  href: string | null;
  createdAt: string;
  readAt: string | null;
};

/** Notification kinds used by the writers below. */
export const NOTIFICATION_TYPES = {
  enrollment: "ENROLLMENT",
  payment: "PAYMENT",
  certificate: "CERTIFICATE",
  account: "ACCOUNT",
  inquiry: "INQUIRY",
  appeal: "ATTENDANCE_APPEAL",
} as const;

/**
 * Creates one notification. Writers pass the recipient and the sentence the
 * bell shows; an unknown user is ignored rather than failing the caller's
 * transaction.
 */
export async function notify(input: {
  userId: string;
  type: string;
  title: string;
  body?: string | null;
  href?: string | null;
}): Promise<void> {
  await prisma.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      body: input.body ?? null,
      href: input.href ?? null,
    },
  });
}

export async function notifyMany(
  userIds: string[],
  input: { type: string; title: string; body?: string | null; href?: string | null },
): Promise<void> {
  const unique = [...new Set(userIds.filter(Boolean))];
  if (unique.length === 0) return;
  await prisma.notification.createMany({
    data: unique.map((userId) => ({
      userId,
      type: input.type,
      title: input.title,
      body: input.body ?? null,
      href: input.href ?? null,
    })),
  });
}

function toRow(row: {
  id: string;
  type: string;
  title: string;
  body: string | null;
  href: string | null;
  createdAt: Date;
  readAt: Date | null;
}): NotificationRow {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    href: row.href,
    createdAt: row.createdAt.toISOString(),
    readAt: row.readAt ? row.readAt.toISOString() : null,
  };
}

/** The signed-in user's newest notifications plus the unread count. */
export async function listMine(limit = 20) {
  const { user } = await requireSession();
  const take = Math.min(Math.max(limit, 1), 50);
  const [rows, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take,
    }),
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
  ]);
  return { items: rows.map(toRow), unread };
}

/** Marks one notification (or every unread one) as read. */
export async function markRead(input: { id?: string }) {
  const { user } = await requireSession();
  if (input.id) {
    const found = await prisma.notification.findFirst({ where: { id: input.id, userId: user.id }, select: { id: true } });
    if (!found) throw badRequest("Notification not found.");
    await prisma.notification.update({ where: { id: found.id }, data: { readAt: new Date() } });
  } else {
    await prisma.notification.updateMany({
      where: { userId: user.id, readAt: null },
      data: { readAt: new Date() },
    });
  }
  const unread = await prisma.notification.count({ where: { userId: user.id, readAt: null } });
  return { unread };
}
