// Password reset (forgot → email link → reset) and password change for a signed-in user.
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/db/client";
import { ApiError } from "@/lib/api/handler";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, hashToken, type SessionUser } from "@/lib/auth/session";
import { authRateLimit } from "@/lib/security/rate-limit";
import { audit } from "@/lib/audit/index";
import { sendEmail } from "@/lib/email";
import { auditRequest, type ClientInfo } from "@/lib/api/request";
import { RESET_TOKEN_TTL_MINUTES, appUrl, assertPasswordStrength, normalizeEmail } from "@/lib/services/auth-shared";

/**
 * Always behaves the same whether or not the account exists. Returns nothing the caller can
 * use to detect a registered email; delivery problems are only recorded in the audit log.
 */
export async function requestPasswordReset(rawEmail: string, info: ClientInfo): Promise<void> {
  const email = normalizeEmail(rawEmail);
  const request = auditRequest(info);
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.status !== "ACTIVE") return;

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60_000);
  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }),
    prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: hashToken(token), expiresAt } }),
  ]);

  const resetUrl = `${appUrl()}/reset-password?token=${token}`;
  const result = await sendEmail({
    to: user.email,
    subject: "Reset your ZIRAH Academy password",
    text: `Hello ${user.firstName},\n\nWe received a request to reset your password. Open the link below to choose a new one. It expires in ${RESET_TOKEN_TTL_MINUTES} minutes and can be used once.\n\n${resetUrl}\n\nIf you did not request this, you can ignore this email; your password stays unchanged.`,
    html: `<p>Hello ${user.firstName},</p><p>We received a request to reset your password. Open the link below to choose a new one. It expires in ${RESET_TOKEN_TTL_MINUTES} minutes and can be used once.</p><p><a href="${resetUrl}">Reset password</a></p><p>If you did not request this, you can ignore this email; your password stays unchanged.</p>`,
  });
  await audit(prisma, {
    actor: null,
    subjectUserId: user.id,
    action: "password.reset_requested",
    entityType: "user",
    entityId: user.id,
    divisionId: user.divisionId,
    after: { emailDelivered: result.delivered, ...(result.delivered ? { provider: result.provider } : { reason: result.error ?? "unknown" }) },
    request,
  });
  if (!result.delivered) console.error("[auth] password reset email was not delivered:", result.error);
}

export async function resetPassword(token: string, password: string, info: ClientInfo): Promise<void> {
  const request = auditRequest(info);
  const row = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: { select: { id: true, email: true, divisionId: true } } } });
  const invalid = () => new ApiError(400, "invalid_token", "This reset link is invalid or has expired. Request a new one.");
  if (!row || row.usedAt || row.expiresAt.getTime() <= Date.now()) throw invalid();
  assertPasswordStrength(password, row.user.email);

  await prisma.$transaction(async (t) => {
    const used = await t.passwordResetToken.updateMany({ where: { id: row.id, usedAt: null, expiresAt: { gt: new Date() } }, data: { usedAt: new Date() } });
    if (used.count !== 1) throw invalid();
    await t.user.update({ where: { id: row.userId }, data: { passwordHash: hashPassword(password), mustChangePassword: false, failedLoginCount: 0, lockedUntil: null } });
    // A reset invalidates every existing session, including whoever might have held the old password.
    await t.session.updateMany({ where: { userId: row.userId, revokedAt: null }, data: { revokedAt: new Date() } });
    await audit(t, {
      actor: { id: row.userId },
      subjectUserId: row.userId,
      action: "password.changed",
      entityType: "user",
      entityId: row.userId,
      divisionId: row.user.divisionId,
      after: { method: "reset", sessionsRevoked: true },
      request,
    });
  });
}

/** Changes the password of the signed-in user; all other sessions are revoked and a fresh session is issued. */
export async function changePassword(
  user: SessionUser,
  input: { currentPassword: string; newPassword: string },
  info: ClientInfo,
): Promise<{ token: string; expiresAt: Date }> {
  const limit = await authRateLimit(`pw:${user.id}`, info.ip ?? "unknown");
  if (!limit.allowed) throw new ApiError(429, "rate_limited", "Too many attempts. Try again later.", { retryAfterSeconds: Math.ceil((limit.resetAt - Date.now()) / 1000) });
  const request = auditRequest(info);
  const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  if (!verifyPassword(input.currentPassword, row.passwordHash)) {
    await audit(prisma, { actor: { id: user.id }, subjectUserId: user.id, action: "password.change_failed", entityType: "user", entityId: user.id, request });
    throw new ApiError(400, "invalid_current_password", "Your current password is not correct.");
  }
  if (input.currentPassword === input.newPassword) throw new ApiError(422, "password_unchanged", "Choose a password that is different from your current one.", [{ path: "newPassword", message: "Choose a password that is different from your current one." }]);
  assertPasswordStrength(input.newPassword, row.email);

  await prisma.$transaction(async (t) => {
    await t.user.update({ where: { id: user.id }, data: { passwordHash: hashPassword(input.newPassword), mustChangePassword: false } });
    await t.session.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
    await audit(t, { actor: { id: user.id }, subjectUserId: user.id, action: "password.changed", entityType: "user", entityId: user.id, divisionId: user.divisionId, after: { method: "self_change", sessionsRevoked: true }, request });
  });
  const session = await createSession({ userId: user.id, ip: info.ip, userAgent: info.userAgent });
  return { token: session.token, expiresAt: session.expiresAt };
}
