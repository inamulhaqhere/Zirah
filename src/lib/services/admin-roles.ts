// Roles, the permission catalogue, and role → permission assignments.
import type { RoleKey } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { ApiError, badRequest, forbidden, notFound } from "@/lib/api/handler";
import { hasPermission, type SessionUser } from "@/lib/rbac/guard";
import { ALL_PERMISSION_KEYS, PERMISSIONS } from "@/lib/rbac/permissions";
import { audit } from "@/lib/audit/index";
import { auditRequest, type ClientInfo } from "@/lib/api/request";

const ROLE_KEYS = ["SUPER_ADMIN", "ACADEMIC_MANAGER", "MENTOR", "STUDENT"] as const;

export async function listRoles() {
  const roles = await prisma.role.findMany({ include: { permissions: { include: { permission: { select: { key: true } } } }, _count: { select: { users: true } } }, orderBy: { key: "asc" } });
  return roles.map((r) => ({
    key: r.key,
    name: r.name,
    description: r.description,
    isSystem: r.isSystem,
    userCount: r._count.users,
    permissionKeys: r.permissions.map((rp) => rp.permission.key).sort(),
  }));
}

/** Catalogue in its canonical order, followed by any permission that exists only in the database. */
export async function listPermissions() {
  const rows = await prisma.permission.findMany({ select: { key: true, description: true } });
  const byKey = new Map(rows.map((r) => [r.key, r.description]));
  const keys = [...ALL_PERMISSION_KEYS, ...rows.map((r) => r.key).filter((k) => !(k in PERMISSIONS))];
  return keys.map((key) => ({ key, description: byKey.get(key) ?? (PERMISSIONS as Record<string, string>)[key] ?? "" }));
}

/** Replaces the permission set of a role. SUPER_ADMIN is immutable; nobody edits their own role. */
export async function setRolePermissions(actor: SessionUser, roleKey: string, permissionKeys: string[], info: ClientInfo): Promise<{ key: string; permissionKeys: string[] }> {
  if (!(ROLE_KEYS as readonly string[]).includes(roleKey)) throw notFound("Role not found.");
  const role = await prisma.role.findUnique({ where: { key: roleKey as RoleKey }, include: { permissions: { include: { permission: { select: { key: true } } } } } });
  if (!role) throw notFound("Role not found.");
  if (role.key === "SUPER_ADMIN") throw forbidden("The SUPER_ADMIN role always holds every permission and cannot be edited.");
  const ownRole: RoleKey = role.key;
  if (actor.roleKey !== "SUPER_ADMIN" && (ownRole === "ACADEMIC_MANAGER" || ownRole === actor.roleKey)) {
    throw forbidden("You cannot change the permissions of your own role or of the Academic Manager role.");
  }
  const keys = [...new Set(permissionKeys)];
  const perms = keys.length ? await prisma.permission.findMany({ where: { key: { in: keys } }, select: { id: true } }) : [];
  if (perms.length !== keys.length) throw badRequest("One or more permission keys do not exist.");
  const notHeld = keys.filter((k) => !hasPermission(actor, k));
  if (notHeld.length) throw new ApiError(403, "forbidden", "You cannot grant permissions you do not hold.", notHeld.map((key) => ({ path: "permissionKeys", message: key })));

  const before = role.permissions.map((rp) => rp.permission.key).sort();
  await prisma.$transaction(async (t) => {
    const keep = perms.map((p) => p.id);
    await t.rolePermission.deleteMany({ where: { roleId: role.id, ...(keep.length ? { permissionId: { notIn: keep } } : {}) } });
    if (keep.length) await t.rolePermission.createMany({ data: keep.map((permissionId) => ({ roleId: role.id, permissionId })), skipDuplicates: true });
    await audit(t, {
      actor,
      action: "role.permissions_changed",
      entityType: "role",
      entityId: role.id,
      before: { roleKey: role.key, permissionKeys: before },
      after: { roleKey: role.key, permissionKeys: keys.sort() },
      request: auditRequest(info),
    });
  });
  return { key: role.key, permissionKeys: keys.sort() };
}
