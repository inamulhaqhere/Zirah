// Bootstrap of the first (and only) SUPER_ADMIN. Refused once any SUPER_ADMIN exists.
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { ensureBaseData } from "@/lib/db/seed-base";
import { ApiError, conflict } from "@/lib/api/handler";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { audit } from "@/lib/audit/index";
import { auditRequest, type ClientInfo } from "@/lib/api/request";
import { USER_INCLUDE, type AuthUserRow, type PublicUser, assertPasswordStrength, normalizeEmail, toPublicUser } from "@/lib/services/auth-shared";

export async function getSetupStatus(): Promise<{ needed: boolean }> {
  const superAdmins = await prisma.user.count({ where: { role: { key: "SUPER_ADMIN" } } });
  return { needed: superAdmins === 0 };
}

export async function setupSuperAdmin(
  input: { email: string; password: string; firstName: string; lastName: string },
  info: ClientInfo,
): Promise<{ user: PublicUser; token: string; expiresAt: Date }> {
  await ensureBaseData();
  const email = normalizeEmail(input.email);
  assertPasswordStrength(input.password, email);
  const alreadyDone = () => new ApiError(409, "setup_complete", "The initial administrator account already exists. Sign in instead.");

  let user: AuthUserRow;
  try {
    user = await prisma.$transaction(
      async (t) => {
        // Count check inside a serialisable transaction: two concurrent setups cannot both pass.
        if ((await t.user.count({ where: { role: { key: "SUPER_ADMIN" } } })) > 0) throw alreadyDone();
        const role = await t.role.findUniqueOrThrow({ where: { key: "SUPER_ADMIN" } });
        if (await t.user.findUnique({ where: { email }, select: { id: true } })) throw conflict("An account with this email already exists.");
        const created = await t.user.create({
          data: { email, passwordHash: hashPassword(input.password), firstName: input.firstName, lastName: input.lastName, roleId: role.id, divisionId: null, status: "ACTIVE" },
          include: USER_INCLUDE,
        });
        await audit(t, {
          actor: { id: created.id },
          subjectUserId: created.id,
          action: "auth.setup",
          entityType: "user",
          entityId: created.id,
          after: { email, roleKey: "SUPER_ADMIN" },
          request: auditRequest(info),
        });
        return created;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2034") throw alreadyDone();
    throw err;
  }

  const session = await createSession({ userId: user.id, ip: info.ip, userAgent: info.userAgent });
  return { user: toPublicUser(user), token: session.token, expiresAt: session.expiresAt };
}
