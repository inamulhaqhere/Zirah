// Sign-in with per-account throttling and database-backed lockout; sign-out.
import { prisma } from "@/lib/db/client";
import { ensureBaseData } from "@/lib/db/seed-base";
import { ApiError } from "@/lib/api/handler";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, revokeSession, type SessionUser } from "@/lib/auth/session";
import { authRateLimit } from "@/lib/security/rate-limit";
import { audit } from "@/lib/audit/index";
import { auditRequest, type ClientInfo } from "@/lib/api/request";
import { LOCKOUT_MINUTES, MAX_FAILED_LOGINS, USER_INCLUDE, lockoutMessage, toPublicUser, type PublicUser } from "@/lib/services/auth-shared";

/** Verified when the account does not exist so that response time does not reveal whether an email is registered. */
const DUMMY_HASH = hashPassword("timing-equaliser-not-a-real-password");

export async function login(input: { email: string; password: string }, info: ClientInfo): Promise<{ user: PublicUser; token: string; expiresAt: Date }> {
  await ensureBaseData();
  const email = input.email.trim().toLowerCase();
  const limit = await authRateLimit(email, info.ip ?? "unknown");
  if (!limit.allowed) {
    throw new ApiError(429, "rate_limited", "Too many sign-in attempts. Try again later.", { retryAfterSeconds: Math.ceil((limit.resetAt - Date.now()) / 1000) });
  }
  const request = auditRequest(info);
  const invalid = () => new ApiError(401, "invalid_credentials", "Email or password is incorrect.");
  const user = await prisma.user.findUnique({ where: { email }, include: USER_INCLUDE });

  if (!user) {
    verifyPassword(input.password, DUMMY_HASH);
    await audit(prisma, { actor: null, action: "auth.login_failed", entityType: "user", after: { reason: "unknown_account" }, request });
    throw invalid();
  }

  // The password is always verified first. A wrong password answers with the generic 401 whether or not the
  // account is (or just became) locked, so the lockout can never be used to tell that an e-mail is registered.
  const passwordCorrect = verifyPassword(input.password, user.passwordHash);
  const lockedUntil = user.lockedUntil && user.lockedUntil.getTime() > Date.now() ? user.lockedUntil : null;

  if (!passwordCorrect) {
    let locked = !!lockedUntil;
    if (!lockedUntil) {
      const row = await prisma.user.update({ where: { id: user.id }, data: { failedLoginCount: { increment: 1 } } });
      locked = row.failedLoginCount >= MAX_FAILED_LOGINS;
      if (locked) {
        await prisma.user.update({ where: { id: user.id }, data: { lockedUntil: new Date(Date.now() + LOCKOUT_MINUTES * 60_000), failedLoginCount: 0 } });
      }
    }
    await audit(prisma, {
      actor: null,
      subjectUserId: user.id,
      action: "auth.login_failed",
      entityType: "user",
      entityId: user.id,
      divisionId: user.divisionId,
      after: { locked, ...(lockedUntil ? { alreadyLocked: true } : {}) },
      request,
    });
    throw invalid();
  }

  // From here on the password is proven correct, so the answers below disclose nothing to a guesser.
  if (lockedUntil) throw new ApiError(423, "account_locked", lockoutMessage(), { lockedUntil: lockedUntil.toISOString() });

  // Status is checked only after the password is proven correct, so non-active accounts are not disclosed.
  if (user.status !== "ACTIVE") throw new ApiError(403, "account_inactive", "This account is not active. Contact an administrator.");

  await prisma.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() } });
  const session = await createSession({ userId: user.id, ip: info.ip, userAgent: info.userAgent });
  await audit(prisma, { actor: { id: user.id }, action: "auth.login", entityType: "user", entityId: user.id, divisionId: user.divisionId, request });
  return { user: toPublicUser(user), token: session.token, expiresAt: session.expiresAt };
}

export async function logout(token: string, user: SessionUser, info: ClientInfo): Promise<void> {
  await revokeSession(token);
  await audit(prisma, { actor: { id: user.id }, action: "auth.logout", entityType: "user", entityId: user.id, divisionId: user.divisionId, request: auditRequest(info) });
}
