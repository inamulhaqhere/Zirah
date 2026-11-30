// Staff invitations: a role + division (+ extra permissions) bound to an email address.
// Only the SHA-256 hash of the token is stored; the link is returned exactly once to the inviter.
import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { badRequest, forbidden, notFound } from "@/lib/api/handler";
import { assertDivisionAccess, divisionWhere, type SessionUser } from "@/lib/rbac/guard";
import { hashToken } from "@/lib/auth/session";
import { audit } from "@/lib/audit/index";
import { auditRequest, contains, paging, type ClientInfo, type ListQuery } from "@/lib/api/request";
import type { invitationListShape } from "@/lib/validation/admin";
import { INVITATION_TTL_DAYS, appUrl } from "@/lib/services/auth-shared";
import { assertGrantable } from "@/lib/services/admin-users";

const INVITATION_INCLUDE = { role: { select: { key: true } }, division: { select: { code: true, name: true } }, invitedBy: { select: { id: true, firstName: true, lastName: true } } } as const;
type InvitationRow = Prisma.InvitationGetPayload<{ include: typeof INVITATION_INCLUDE }>;

function invitationStatus(row: Pick<InvitationRow, "acceptedAt" | "expiresAt">): "PENDING" | "ACCEPTED" | "EXPIRED" {
  if (row.acceptedAt) return "ACCEPTED";
  return row.expiresAt.getTime() <= Date.now() ? "EXPIRED" : "PENDING";
}

function toInvitation(row: InvitationRow) {
  const parsed = Array.isArray(row.extraPermissions) ? (row.extraPermissions as unknown[]).filter((k): k is string => typeof k === "string") : [];
  return {
    id: row.id,
    email: row.email,
    firstName: row.firstName,
    lastName: row.lastName,
    roleKey: row.role.key,
    divisionId: row.divisionId,
    divisionCode: row.division.code,
    divisionName: row.division.name,
    extraPermissions: parsed,
    status: invitationStatus(row),
    expiresAt: row.expiresAt,
    acceptedAt: row.acceptedAt,
    createdAt: row.createdAt,
    invitedBy: row.invitedBy,
  };
}

export async function createInvitation(
  actor: SessionUser,
  input: { email: string; firstName: string; lastName: string; roleKey: "ACADEMIC_MANAGER" | "MENTOR"; divisionId: string; extraPermissions?: string[] },
  info: ClientInfo,
): Promise<{ id: string; inviteUrl: string; expiresAt: Date }> {
  const email = input.email.trim().toLowerCase();
  const role = await prisma.role.findUnique({ where: { key: input.roleKey } });
  if (!role) throw badRequest("Unknown role.");
  const division = await prisma.division.findUnique({ where: { id: input.divisionId } });
  if (!division) throw badRequest("Unknown division.");
  assertDivisionAccess(actor, division.id);
  const extra = [...new Set(input.extraPermissions ?? [])];
  if (actor.roleKey !== "SUPER_ADMIN") {
    if (input.roleKey === "ACADEMIC_MANAGER") throw forbidden("Only a Super Administrator can invite an Academic Manager.");
    assertGrantable(actor, extra);
  }
  const perms = extra.length ? await prisma.permission.findMany({ where: { key: { in: extra } }, select: { key: true } }) : [];
  if (perms.length !== extra.length) throw badRequest("One or more permission keys do not exist.");
  if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) throw badRequest("An account with this email already exists.");

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000);
  const invitation = await prisma.$transaction(async (t) => {
    // One outstanding invitation per e-mail: re-inviting invalidates earlier unused links (possibly with a different role).
    const superseded = await t.invitation.deleteMany({ where: { email, acceptedAt: null } });
    const created = await t.invitation.create({
      data: { email, firstName: input.firstName, lastName: input.lastName, roleId: role.id, divisionId: division.id, extraPermissions: extra, tokenHash: hashToken(token), expiresAt, invitedById: actor.id },
      include: INVITATION_INCLUDE,
    });
    await audit(t, {
      actor,
      action: "invitation.created",
      entityType: "invitation",
      entityId: created.id,
      divisionId: division.id,
      after: { ...toInvitation(created), expiresAt, supersededInvitations: superseded.count },
      request: auditRequest(info),
    });
    return created;
  });
  return { id: invitation.id, inviteUrl: `${appUrl()}/register?invite=${token}`, expiresAt };
}

export async function listInvitations(actor: SessionUser, q: ListQuery<typeof invitationListShape>) {
  const now = new Date();
  if (q.divisionId) assertDivisionAccess(actor, q.divisionId);
  const where: Prisma.InvitationWhereInput = {
    ...divisionWhere(actor),
    ...(q.divisionId ? { divisionId: q.divisionId } : {}),
    ...(contains(q.q) ? { email: contains(q.q) } : {}),
    ...(q.status === "PENDING" ? { acceptedAt: null, expiresAt: { gt: now } } : {}),
    ...(q.status === "ACCEPTED" ? { acceptedAt: { not: null } } : {}),
    ...(q.status === "EXPIRED" ? { acceptedAt: null, expiresAt: { lte: now } } : {}),
  };
  const { skip, take, page, pageSize } = paging(q);
  const [rows, total] = await Promise.all([
    prisma.invitation.findMany({ where, include: INVITATION_INCLUDE, orderBy: { createdAt: "desc" }, skip, take }),
    prisma.invitation.count({ where }),
  ]);
  return { data: rows.map(toInvitation), total, page, pageSize };
}

/** Revoking removes the invitation, so its token can no longer be redeemed under any circumstance. */
export async function revokeInvitation(actor: SessionUser, id: string, info: ClientInfo): Promise<{ id: string }> {
  const row = await prisma.invitation.findFirst({ where: { id, ...divisionWhere(actor) }, include: INVITATION_INCLUDE });
  if (!row) throw notFound("Invitation not found.");
  assertDivisionAccess(actor, row.divisionId);
  const snapshot = toInvitation(row);
  await prisma.$transaction(async (t) => {
    await t.invitation.delete({ where: { id } });
    await audit(t, { actor, action: "invitation.revoked", entityType: "invitation", entityId: id, divisionId: row.divisionId, before: snapshot, ...auditRequest(info) });
  });
  return { id };
}
