// Deny-by-default guards. Every protected page and API uses one of these.
import { redirect } from "next/navigation";
import { connection } from "next/server";
import type { RoleKey } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { getCurrentSession, type AuthSession, type SessionUser } from "@/lib/auth/session";
import { ApiError } from "@/lib/api/handler";

export type { AuthSession, SessionUser };

/** Returns the session or throws 401 (API) — use inside route handlers. */
export async function requireSession(): Promise<AuthSession> {
  const s = await getCurrentSession();
  if (!s) throw new ApiError(401, "unauthenticated", "Sign in to continue.");
  return s;
}

export function hasPermission(user: SessionUser, key: string): boolean {
  if (user.roleKey === "SUPER_ADMIN") return true;
  return user.rolePermissionKeys.includes(key) || user.extraPermissionKeys.includes(key);
}

export async function requirePermission(key: string): Promise<AuthSession> {
  const s = await requireSession();
  if (!hasPermission(s.user, key)) throw new ApiError(403, "forbidden", "You do not have permission to perform this action.");
  return s;
}

export function requireAnyPermission(keys: string[]): Promise<AuthSession> {
  return requireSession().then((s) => {
    if (!keys.some((k) => hasPermission(s.user, k))) throw new ApiError(403, "forbidden", "You do not have permission to perform this action.");
    return s;
  });
}

export async function requireRole(roles: RoleKey[]): Promise<AuthSession> {
  const s = await requireSession();
  if (!roles.includes(s.user.roleKey)) throw new ApiError(403, "forbidden", "You do not have permission to perform this action.");
  return s;
}

export function homeFor(role: RoleKey): string {
  return role === "STUDENT" ? "/portal/student" : role === "MENTOR" ? "/portal/mentor" : "/admin";
}

/**
 * For server components and layouts: redirects to login (no session), to the role's home
 * (wrong role) or /forbidden (missing permission) instead of throwing JSON errors.
 */
export async function requirePage(
  opts: { roles?: RoleKey[]; permission?: string; anyPermission?: readonly string[]; loginPath?: string } = {}
): Promise<AuthSession> {
  // Session reads the clock (expiry, permission windows), so the page must render per request.
  // Outside a render (unit tests, scripts) there is no request scope to mark; ignore that.
  try {
    await connection();
  } catch {
    /* not in a request scope */
  }
  const s = await getCurrentSession();
  if (!s) redirect(opts.loginPath ?? "/login");
  if (opts.roles && !opts.roles.includes(s.user.roleKey)) redirect(homeFor(s.user.roleKey));
  if (opts.permission && !hasPermission(s.user, opts.permission)) redirect("/forbidden");
  if (opts.anyPermission?.length && !opts.anyPermission.some((key) => hasPermission(s.user, key))) redirect("/forbidden");
  return s;
}

/**
 * Division scope for data access. `undefined` means unrestricted (SUPER_ADMIN only).
 * Everyone else is restricted to their home division plus explicit division access.
 */
export function divisionScope(user: SessionUser): string[] | undefined {
  if (user.roleKey === "SUPER_ADMIN") return undefined;
  return user.divisionIds;
}

/** Where-clause fragment that enforces division scope on any model with `divisionId`. */
export function divisionWhere(user: SessionUser): { divisionId?: { in: string[] } } {
  const ids = divisionScope(user);
  return ids ? { divisionId: { in: ids } } : {};
}

/** Throws 403 when `divisionId` is outside the user's scope. SUPER_ADMIN passes. */
export function assertDivisionAccess(user: SessionUser, divisionId: string | null | undefined): void {
  if (user.roleKey === "SUPER_ADMIN") return;
  if (!divisionId) throw new ApiError(403, "forbidden", "This record has no division assignment you can access.");
  if (!user.divisionIds.includes(divisionId)) throw new ApiError(403, "forbidden", "This record belongs to a division you are not assigned to.");
}

/** True when a mentor/staff member is allowed to see a student (assigned batch, shared division scope, or self). */
export async function canAccessStudent(user: SessionUser, studentId: string): Promise<boolean> {
  if (user.roleKey === "SUPER_ADMIN") return true;
  if (user.id === studentId) return true;
  const scope = divisionScope(user);
  if (scope && !scope.length) return false;
  if (user.roleKey === "MENTOR") {
    const shared = await prisma.batchMentor.findFirst({
      where: { mentorId: user.id, batch: { enrollments: { some: { studentId, status: { in: ["ACTIVE", "APPROVED", "COMPLETED", "PAYMENT_PENDING", "PENDING_APPROVAL"] } } } } },
    });
    return !!shared;
  }
  const student = await prisma.user.findFirst({ where: { id: studentId, ...(scope ? { divisionId: { in: scope } } : {}) }, select: { id: true } });
  return !!student;
}

/** True when a mentor is assigned to the course through one of its batches. */
export async function isMentorOfCourse(user: SessionUser, courseId: string): Promise<boolean> {
  if (user.roleKey === "SUPER_ADMIN") return true;
  if (user.roleKey !== "MENTOR") return false;
  const row = await prisma.batchMentor.findFirst({ where: { mentorId: user.id, batch: { courseId } } });
  return !!row;
}

export async function isStudentEnrolled(studentId: string, courseId: string): Promise<boolean> {
  const e = await prisma.enrollment.findFirst({ where: { studentId, courseId, status: { in: ["ACTIVE", "APPROVED", "COMPLETED"] } }, select: { id: true } });
  return !!e;
}
