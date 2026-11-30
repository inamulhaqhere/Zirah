// User administration: staff accounts, status, password resets, extra permissions and division access.
// Every write is permission-checked by the route, scoped here, and audited with before/after snapshots.
import { randomInt } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { ApiError, badRequest, conflict, forbidden, notFound } from "@/lib/api/handler";
import { assertDivisionAccess, divisionWhere, hasPermission, type SessionUser } from "@/lib/rbac/guard";
import { hashPassword } from "@/lib/auth/password";
import { audit, sanitizeSnapshot } from "@/lib/audit/index";
import { auditRequest, contains, omit, paging, type ClientInfo, type ListQuery } from "@/lib/api/request";
import type { userListShape } from "@/lib/validation/admin";

export const ADMIN_USER_INCLUDE = { role: { select: { key: true } }, division: { select: { code: true, name: true } } } as const satisfies Prisma.UserInclude;
export type AdminUserRow = Prisma.UserGetPayload<{ include: typeof ADMIN_USER_INCLUDE }>;

export type AdminUser = Omit<AdminUserRow, "passwordHash" | "role" | "division"> & { roleKey: string; divisionCode: string | null; divisionName: string | null };

export function toAdminUser(u: AdminUserRow): AdminUser {
  return { ...omit(u, ["passwordHash", "role", "division"]), roleKey: u.role.key, divisionCode: u.division?.code ?? null, divisionName: u.division?.name ?? null };
}

/** Non-super administrators may neither manage SUPER_ADMIN accounts nor accounts outside their divisions. */
function assertCanManage(actor: SessionUser, target: { role: { key: string }; divisionId: string | null }): void {
  if (target.role.key === "SUPER_ADMIN" && actor.roleKey !== "SUPER_ADMIN") throw forbidden("Only a Super Administrator can manage SUPER_ADMIN accounts.");
  assertDivisionAccess(actor, target.divisionId);
}

/** A permission may only be granted by someone who holds it (SUPER_ADMIN holds everything). */
export function assertGrantable(actor: SessionUser, keys: readonly string[]): void {
  const denied = keys.filter((k) => !hasPermission(actor, k));
  if (denied.length) throw new ApiError(403, "forbidden", "You cannot grant permissions you do not hold.", denied.map((key) => ({ path: "permissionKeys", message: key })));
}

export async function loadUserRow(id: string): Promise<AdminUserRow> {
  const row = await prisma.user.findUnique({ where: { id }, include: ADMIN_USER_INCLUDE });
  if (!row) throw notFound("User not found.");
  return row;
}

export function generateTemporaryPassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  let body = "";
  for (let i = 0; i < 14; i += 1) body += alphabet[randomInt(alphabet.length)];
  return `Zr${body}!7`;
}

export async function listUsers(actor: SessionUser, q: ListQuery<typeof userListShape>) {
  const where: Prisma.UserWhereInput = {
    ...divisionWhere(actor),
    ...(q.roleKey ? { role: { key: q.roleKey } } : {}),
    ...(q.divisionId ? { divisionId: q.divisionId } : {}),
    ...(q.status ? { status: q.status } : {}),
    ...(q.q
      ? { OR: [{ email: contains(q.q) }, { firstName: contains(q.q) }, { lastName: contains(q.q) }] }
      : {}),
  };
  if (q.divisionId) assertDivisionAccess(actor, q.divisionId);
  const { skip, take, page, pageSize } = paging(q);
  const [rows, total] = await Promise.all([
    prisma.user.findMany({ where, include: ADMIN_USER_INCLUDE, orderBy: { createdAt: "desc" }, skip, take }),    prisma.user.count({ where }),
  ]);
  return { data: rows.map(toAdminUser), total, page, pageSize };
}

export async function createUser(
  actor: SessionUser,
  input: {
    email: string;
    firstName: string;
    lastName: string;
    roleKey: "ACADEMIC_MANAGER" | "MENTOR" | "STUDENT";
    divisionId: string;
    phone?: string;
    extraPermissions?: string[];
    reason?: string;
  },
  info: ClientInfo,
): Promise<{ user: AdminUser; temporaryPassword: string }> {
  const email = input.email.trim().toLowerCase();
  const role = await prisma.role.findUnique({ where: { key: input.roleKey } });
  if (!role) throw badRequest("Unknown role.");
  const division = await prisma.division.findUnique({ where: { id: input.divisionId } });
  if (!division) throw badRequest("Unknown division.");
  assertDivisionAccess(actor, division.id);
  const extra = input.extraPermissions ?? [];
  if (input.roleKey === "STUDENT" && extra.length) throw badRequest("Extra permissions cannot be attached to a student account.");
  if (actor.roleKey !== "SUPER_ADMIN") {
    if (input.roleKey === "ACADEMIC_MANAGER") throw forbidden("Only a Super Administrator can create Academic Manager accounts.");
    assertGrantable(actor, extra);
  }
  if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) throw conflict("An account with this email already exists.");
  const perms = extra.length ? await prisma.permission.findMany({ where: { key: { in: extra } }, select: { id: true, key: true } }) : [];
  if (perms.length !== new Set(extra).size) throw badRequest("One or more permission keys do not exist.");

  const temporaryPassword = generateTemporaryPassword();
  const passwordHash = hashPassword(temporaryPassword);
  const user = await prisma.$transaction(async (t) => {
    const created = await t.user.create({
      data: {
        email,
        passwordHash,
        firstName: input.firstName,
        lastName: input.lastName,
        phone: input.phone ?? null,
        roleId: role.id,
        divisionId: division.id,
        status: "ACTIVE",
        mustChangePassword: true,
      },
      include: ADMIN_USER_INCLUDE,
    });
    if (perms.length) {
      await t.userPermission.createMany({ data: perms.map((p) => ({ userId: created.id, permissionId: p.id, grantedById: actor.id, reason: input.reason ?? "Granted at account creation" })) });
    }
    await audit(t, {
      actor,
      subjectUserId: created.id,
      action: "user.created",
      entityType: "user",
      entityId: created.id,
      divisionId: division.id,
      after: { ...toAdminUser(created), roleKey: input.roleKey, extraPermissions: perms.map((p) => p.key) },
      ...auditRequest(info),
    });
    return created;
  });
  return { user: toAdminUser(user), temporaryPassword };
}

export async function updateUser(
  actor: SessionUser,
  id: string,
  input: {
    firstName?: string;
    lastName?: string;
    phone?: string | null;
    roleKey?: "ACADEMIC_MANAGER" | "MENTOR" | "STUDENT";
    divisionId?: string;
    timezone?: string;
    country?: string | null;
    bio?: string | null;
  },
  info: ClientInfo,
): Promise<AdminUser> {
  const before = await loadUserRow(id);
  assertCanManage(actor, before);
  if (input.roleKey && input.roleKey !== before.role.key) {
    if (before.id === actor.id) throw badRequest("You cannot change the role of your own account.");
    if (input.roleKey === "ACADEMIC_MANAGER" && actor.roleKey !== "SUPER_ADMIN") throw forbidden("Only a Super Administrator can assign the Academic Manager role.");
  }
  if (input.divisionId && input.divisionId !== before.divisionId) assertDivisionAccess(actor, input.divisionId);
  const role = input.roleKey && input.roleKey !== before.role.key ? await prisma.role.findUniqueOrThrow({ where: { key: input.roleKey } }) : null;
  const data: Prisma.UserUpdateInput = {
    ...(input.firstName !== undefined ? { firstName: input.firstName } : {}),
    ...(input.lastName !== undefined ? { lastName: input.lastName } : {}),
    ...(input.phone !== undefined ? { phone: input.phone } : {}),
    ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
    ...(input.country !== undefined ? { country: input.country } : {}),
    ...(input.bio !== undefined ? { bio: input.bio } : {}),
    ...(input.divisionId !== undefined ? { division: { connect: { id: input.divisionId } } } : {}),
    ...(role ? { role: { connect: { id: role.id } } } : {}),
  };
  const after = await prisma.$transaction(async (t) => {
    const updated = await t.user.update({ where: { id }, data, include: ADMIN_USER_INCLUDE });
    await audit(t, {
      actor,
      subjectUserId: id,
      action: "user.updated",
      entityType: "user",
      entityId: id,
      divisionId: updated.divisionId,
      before: sanitizeSnapshot(toAdminUser(before)),
      after: sanitizeSnapshot(toAdminUser(updated)),
      ...auditRequest(info),
    });
    return updated;
  });
  return toAdminUser(after);
}

/** ACTIVE clears the lockout; SUSPENDED / DEACTIVATED end every session of the account. */
export async function setUserStatus(actor: SessionUser, id: string, status: "ACTIVE" | "SUSPENDED" | "DEACTIVATED", reason: string, info: ClientInfo): Promise<AdminUser> {
  const before = await loadUserRow(id);
  assertCanManage(actor, before);
  if (before.id === actor.id) throw badRequest("You cannot change the status of your own account.");
  const data: Prisma.UserUpdateInput = { status };
  if (status === "ACTIVE") Object.assign(data, { failedLoginCount: 0, lockedUntil: null });
  const after = await prisma.$transaction(async (t) => {
    const updated = await t.user.update({ where: { id }, data, include: ADMIN_USER_INCLUDE });
    if (status !== "ACTIVE") await t.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
    await audit(t, {
      actor,
      subjectUserId: id,
      action: "user.status.changed",
      entityType: "user",
      entityId: id,
      divisionId: updated.divisionId,
      before: { status: before.status },
      after: { status, reason, sessionsRevoked: status !== "ACTIVE" },
      ...auditRequest(info),
    });
    return updated;
  });
  return toAdminUser(after);
}

export async function resetUserPassword(actor: SessionUser, id: string, reason: string | undefined, info: ClientInfo): Promise<{ temporaryPassword: string; user: AdminUser }> {
  const before = await loadUserRow(id);
  assertCanManage(actor, before);
  if (before.id === actor.id) throw badRequest("Use the change-password endpoint for your own account.");
  const temporaryPassword = generateTemporaryPassword();
  const passwordHash = hashPassword(temporaryPassword);
  const after = await prisma.$transaction(async (t) => {
    const updated = await t.user.update({
      where: { id },
      data: { passwordHash, mustChangePassword: true, failedLoginCount: 0, lockedUntil: null },
      include: ADMIN_USER_INCLUDE,
    });
    await t.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
    await audit(t, {
      actor,
      subjectUserId: id,
      action: "password.changed",
      entityType: "user",
      entityId: id,
      divisionId: updated.divisionId,
      after: { method: "admin_reset", mustChangePassword: true, sessionsRevoked: true, ...(reason ? { reason } : {}) },
      ...auditRequest(info),
    });
    return updated;
  });
  return { temporaryPassword, user: toAdminUser(after) };
}

export type UserPermissionsView = {
  roleKey: string;
  rolePermissions: string[];
  extraPermissions: string[];
  extraPermissionDetails: { key: string; reason: string; grantedAt: Date; expiresAt: Date | null }[];
};

async function permissionsView(id: string): Promise<UserPermissionsView> {
  const row = await prisma.user.findUnique({
    where: { id },
    select: { role: { select: { key: true, permissions: { include: { permission: { select: { key: true } } } } } }, extraPermissions: { include: { permission: { select: { key: true } } } } },
  });
  if (!row) throw notFound("User not found.");
  return {
    roleKey: row.role.key,
    rolePermissions: row.role.permissions.map((rp) => rp.permission.key).sort(),
    extraPermissions: row.extraPermissions.map((up) => up.permission.key).sort(),
    extraPermissionDetails: row.extraPermissions.map((up) => ({ key: up.permission.key, reason: up.reason, grantedAt: up.createdAt, expiresAt: up.expiresAt })),
  };
}

function assertPermissionTarget(actor: SessionUser, target: AdminUserRow): void {
  assertCanManage(actor, target);
  if (target.role.key === "SUPER_ADMIN") throw badRequest("SUPER_ADMIN always holds every permission.");
  if (target.role.key === "STUDENT") throw badRequest("Extra permissions cannot be attached to a student account.");
}

export async function getUserPermissions(actor: SessionUser, id: string): Promise<UserPermissionsView> {
  assertCanManage(actor, await loadUserRow(id));
  return permissionsView(id);
}

/** Replaces the full set of extra permissions of a staff/mentor account. */
export async function setUserPermissions(
  actor: SessionUser,
  id: string,
  permissionKeys: string[],
  reason: string,
  info: ClientInfo,
): Promise<UserPermissionsView> {
  const target = await loadUserRow(id);
  assertPermissionTarget(actor, target);
  const keys = [...new Set(permissionKeys)];
  const perms = keys.length ? await prisma.permission.findMany({ where: { key: { in: keys } }, select: { id: true } }) : [];
  if (perms.length !== keys.length) throw badRequest("One or more permission keys do not exist.");
  assertGrantable(actor, keys);

  const before = await permissionsView(id);
  await prisma.$transaction(async (t) => {
    await t.userPermission.deleteMany({ where: { userId: id } });
    if (perms.length) await t.userPermission.createMany({ data: perms.map((p) => ({ userId: id, permissionId: p.id, grantedById: actor.id, reason })) });
    await audit(t, {
      actor,
      subjectUserId: id,
      action: "permissions.changed",
      entityType: "user",
      entityId: id,
      divisionId: target.divisionId,
      before: { extraPermissions: before.extraPermissions },
      after: { extraPermissions: keys, reason },
      ...auditRequest(info),
    });
  });
  return permissionsView(id);
}

/** Replaces the set of divisions a staff/mentor account may access (in addition to its home division). */
export async function setUserDivisionAccess(
  actor: SessionUser,
  id: string,
  divisionIds: string[],
  reason: string,
  info: ClientInfo,
): Promise<{ divisionIds: string[]; homeDivisionId: string | null }> {
  const target = await loadUserRow(id);
  assertCanManage(actor, target);
  if (target.role.key === "SUPER_ADMIN") throw badRequest("SUPER_ADMIN already has access to every division.");
  const ids = [...new Set(divisionIds)];
  const divisions = ids.length ? await prisma.division.findMany({ where: { id: { in: ids } }, select: { id: true } }) : [];
  if (divisions.length !== ids.length) throw badRequest("One or more divisions do not exist.");
  for (const divisionId of ids) assertDivisionAccess(actor, divisionId);

  const before = await prisma.userDivisionAccess.findMany({ where: { userId: id }, select: { divisionId: true } });
  await prisma.$transaction(async (t) => {
    await t.userDivisionAccess.deleteMany({ where: { userId: id, ...(ids.length ? { divisionId: { notIn: ids } } : {}) } });
    const existing = new Set((await t.userDivisionAccess.findMany({ where: { userId: id }, select: { divisionId: true } })).map((r) => r.divisionId));
    const missing = ids.filter((divisionId) => !existing.has(divisionId));
    if (missing.length) await t.userDivisionAccess.createMany({ data: missing.map((divisionId) => ({ userId: id, divisionId, grantedById: actor.id, reason })) });
    await audit(t, {
      actor,
      subjectUserId: id,
      action: "division_access.changed",
      entityType: "user",
      entityId: id,
      divisionId: target.divisionId,
      before: { divisionIds: before.map((r) => r.divisionId) },
      after: { divisionIds: ids, reason },
      ...auditRequest(info),
    });
  });
  return { divisionIds: ids, homeDivisionId: target.divisionId };
}
