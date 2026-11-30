// Registration: open STUDENT sign-up and activation of invited staff (hashed, single-use, expiring token).
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { ensureBaseData } from "@/lib/db/seed-base";
import { ApiError, conflict, forbidden } from "@/lib/api/handler";
import { hashPassword } from "@/lib/auth/password";
import { hashToken } from "@/lib/auth/session";
import { audit } from "@/lib/audit/index";
import { auditRequest, type ClientInfo } from "@/lib/api/request";
import { USER_INCLUDE, assertPasswordStrength, normalizeEmail, toPublicUser, type PublicUser } from "@/lib/services/auth-shared";

const extraPermissionsSchema = z.array(z.string()).max(100);

export type RegisterInput = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  divisionCode?: "NATIONAL" | "INTERNATIONAL";
  phone?: string;
  inviteToken?: string;
};

export async function register(input: RegisterInput, info: ClientInfo): Promise<{ user: PublicUser; invited: boolean }> {
  await ensureBaseData();
  const email = normalizeEmail(input.email);
  assertPasswordStrength(input.password, email);
  const request = auditRequest(info);
  const passwordHash = hashPassword(input.password);
  const common = { email, firstName: input.firstName, lastName: input.lastName, phone: input.phone ?? null, status: "ACTIVE" as const, passwordHash };

  if (input.inviteToken) {
    const invalidInvite = () => new ApiError(400, "invalid_invite", "This invitation link is invalid or has expired.");
    const invite = await prisma.invitation.findUnique({ where: { tokenHash: hashToken(input.inviteToken) }, include: { role: { select: { key: true } } } });
    if (!invite || invite.acceptedAt || invite.expiresAt.getTime() <= Date.now()) throw invalidInvite();
    if (invite.email.toLowerCase() !== email) throw new ApiError(403, "invite_mismatch", "This invitation was issued for a different email address.");
    if (invite.role.key === "SUPER_ADMIN") throw forbidden("The SUPER_ADMIN role cannot be registered.");
    if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) throw conflict("An account with this email already exists.");

    const parsed = extraPermissionsSchema.safeParse(invite.extraPermissions);
    const extra: string[] = parsed.success ? parsed.data : [];
    const granted = extra.length ? await prisma.permission.findMany({ where: { key: { in: extra } }, select: { id: true } }) : [];

    const user = await prisma.$transaction(async (t) => {
      // Single use: claiming the invitation inside the transaction makes a second redemption fail.
      const claimed = await t.invitation.updateMany({ where: { id: invite.id, acceptedAt: null, expiresAt: { gt: new Date() } }, data: { acceptedAt: new Date() } });
      if (claimed.count !== 1) throw invalidInvite();
      const created = await t.user.create({ data: { ...common, roleId: invite.roleId, divisionId: invite.divisionId }, include: USER_INCLUDE });
      if (granted.length) {
        await t.userPermission.createMany({ data: granted.map((p) => ({ userId: created.id, permissionId: p.id, grantedById: invite.invitedById, reason: "Granted with staff invitation" })) });
      }
      await audit(t, {
        actor: { id: created.id },
        subjectUserId: created.id,
        action: "user.created",
        entityType: "user",
        entityId: created.id,
        divisionId: created.divisionId,
        after: { ...toPublicUser(created), via: "invitation", invitationId: invite.id, extraPermissions: extra },
        request,
      });
      return created;
    });
    return { user: toPublicUser(user), invited: true };
  }

  const division = await prisma.division.findUnique({ where: { code: input.divisionCode ?? "NATIONAL" } });
  if (!division || !division.isActive) {
    throw new ApiError(422, "division_closed", "This division is not open for registration.", [{ path: "divisionCode", message: "Choose an available division." }]);
  }
  const role = await prisma.role.findUniqueOrThrow({ where: { key: "STUDENT" } });
  if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) throw conflict("An account with this email already exists.");

  const user = await prisma.$transaction(async (t) => {
    const created = await t.user.create({ data: { ...common, roleId: role.id, divisionId: division.id }, include: USER_INCLUDE });
    await audit(t, {
      actor: { id: created.id },
      subjectUserId: created.id,
      action: "user.created",
      entityType: "user",
      entityId: created.id,
      divisionId: division.id,
      after: { ...toPublicUser(created), via: "public_registration" },
      request,
    });
    return created;
  });
  return { user: toPublicUser(user), invited: false };
}
