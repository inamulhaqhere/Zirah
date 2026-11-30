// Shared fixtures for integration tests. Test accounts are clearly named and always removed by `removeFixtureUsers`.
import type { DivisionCode, Prisma, PrismaClient, RoleKey } from "@prisma/client";
import { omit } from "@/lib/api/request";
import type { SessionUser } from "@/lib/auth/session";

export type TestError = { status: number; code: string; message: string; details?: unknown };
export type ClientInfo = { ip: string | null; userAgent: string | null; headers: Headers | null };

export const testInfo = (ip = "127.0.0.1"): ClientInfo => ({ ip, userAgent: "integration-test", headers: null });

/** Runs `fn` and returns the ApiError it threw, or null when it succeeded. */
export async function errorOf(fn: () => Promise<unknown>): Promise<TestError | null> {
  try {
    await fn();
    return null;
  } catch (e) {
    const err = e as Partial<TestError>;
    return { status: err.status ?? -1, code: err.code ?? "unknown", message: err.message ?? String(e), details: err.details };
  }
}

export const statusOf = async (fn: () => Promise<unknown>): Promise<number> => (await errorOf(fn))?.status ?? 200;

const FIXTURE_INCLUDE = { role: { select: { key: true } }, division: { select: { code: true, name: true } } } as const;
export type FixtureRow = Prisma.UserGetPayload<{ include: typeof FIXTURE_INCLUDE }>;
export type FixtureUser = { row: FixtureRow; user: SessionUser };

/** A placeholder hash that can never be used to sign in; tests that need a real password use the auth services. */
export const NOT_A_LOGIN_HASH = "scrypt$integration-test$not-a-real-login";

/**
 * Creates a test account and a matching SessionUser. `sessionDivisionIds` models the session's division scope
 * (home division + explicit access); pass [] for SUPER_ADMIN, whose empty list means "all divisions".
 */
export async function createFixtureUser(
  db: PrismaClient,
  opts: { email: string; firstName?: string; role: RoleKey; division?: { id: string; code: DivisionCode } | null; sessionDivisionIds?: string[] },
): Promise<FixtureUser> {
  const role = await db.role.findUniqueOrThrow({ where: { key: opts.role } });
  const row = await db.user.create({
    data: { email: opts.email, passwordHash: NOT_A_LOGIN_HASH, firstName: opts.firstName ?? "Test", lastName: "Fixture", roleId: role.id, divisionId: opts.division?.id ?? null },
    include: FIXTURE_INCLUDE,
  });
  const user: SessionUser = {
    ...omit(row, ["passwordHash", "role"]),
    roleKey: row.role.key,
    extraPermissionKeys: [],
    rolePermissionKeys: [],
    divisionCode: opts.division?.code ?? null,
    divisionIds: opts.sessionDivisionIds ?? [],
  };
  return { row, user };
}

/** Deletes everything the given test accounts produced, in dependency order. Only pass fixture ids here. */
export async function removeFixtureUsers(db: PrismaClient, ids: string[]): Promise<void> {
  if (!ids.length) return;
  await db.auditLog.deleteMany({ where: { OR: [{ actorId: { in: ids } }, { subjectUserId: { in: ids } }] } });
  await db.invitation.deleteMany({ where: { invitedById: { in: ids } } });
  await db.passwordResetToken.deleteMany({ where: { userId: { in: ids } } });
  await db.session.deleteMany({ where: { userId: { in: ids } } });
  await db.userPermission.deleteMany({ where: { OR: [{ userId: { in: ids } }, { grantedById: { in: ids } }] } });
  await db.userDivisionAccess.deleteMany({ where: { OR: [{ userId: { in: ids } }, { grantedById: { in: ids } }] } });
  await db.user.deleteMany({ where: { id: { in: ids } } });
}
