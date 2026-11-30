// Audit log read access, scoped to the reader's divisions.
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { forbidden } from "@/lib/api/handler";
import { divisionScope, type SessionUser } from "@/lib/rbac/guard";
import { contains, paging, type ListQuery } from "@/lib/api/request";
import type { auditListShape } from "@/lib/validation/admin";

const ACTOR = { select: { id: true, firstName: true, lastName: true, email: true } } as const;

export async function listAudit(actor: SessionUser, q: ListQuery<typeof auditListShape>) {
  const scope = divisionScope(actor);
  if (q.divisionId) {
    // Entries tagged with a division the reader is not assigned to are invisible to them.
    if (actor.roleKey !== "SUPER_ADMIN" && !actor.divisionIds.includes(q.divisionId)) throw forbidden("This audit trail belongs to a division you are not assigned to.");
  }
  const where: Prisma.AuditLogWhereInput = {
    // Entries without a division (bootstrap, sign-in of undivided accounts) are only for the Super Administrator.
    ...(scope ? { divisionId: { in: scope } } : {}),
    ...(q.divisionId ? { divisionId: q.divisionId } : {}),
    ...(q.action ? { action: q.action } : {}),
    ...(q.actorId ? { actorId: q.actorId } : {}),
    ...(q.entityType ? { entityType: q.entityType } : {}),
    ...(q.from || q.to ? { createdAt: { ...(q.from ? { gte: q.from } : {}), ...(q.to ? { lte: q.to } : {}) } } : {}),
    ...(contains(q.q) ? { OR: [{ action: contains(q.q) }, { entityType: contains(q.q) }, { entityId: contains(q.q) }] } : {}),
  };
  const { skip, take, page, pageSize } = paging(q);
  const [rows, total] = await Promise.all([
    prisma.auditLog.findMany({ where, include: { actor: ACTOR, subject: { select: { id: true, firstName: true, lastName: true } } }, orderBy: { createdAt: "desc" }, skip, take }),
    prisma.auditLog.count({ where }),
  ]);
  return { data: rows, total, page, pageSize };
}
