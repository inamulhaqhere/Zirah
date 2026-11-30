// Own-profile updates for the signed-in user.
import { prisma } from "@/lib/db/client";
import { ApiError } from "@/lib/api/handler";
import { audit, sanitizeSnapshot } from "@/lib/audit/index";
import { auditRequest, type ClientInfo } from "@/lib/api/request";
import { USER_INCLUDE, toPublicUser, type PublicUser } from "@/lib/services/auth-shared";
import type { ProfileInput } from "@/lib/validation/auth";

export async function updateProfile(userId: string, input: ProfileInput, info: ClientInfo): Promise<PublicUser> {
  const before = await prisma.user.findUnique({ where: { id: userId }, include: USER_INCLUDE });
  if (!before) throw new ApiError(404, "not_found", "Account not found.");
  const data = {
    ...(input.firstName !== undefined ? { firstName: input.firstName } : {}),
    ...(input.lastName !== undefined ? { lastName: input.lastName } : {}),
    ...(input.phone !== undefined ? { phone: input.phone } : {}),
    ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
    ...(input.bio !== undefined ? { bio: input.bio } : {}),
    ...(input.country !== undefined ? { country: input.country } : {}),
  };
  if (Object.keys(data).length === 0) return toPublicUser(before);

  const after = await prisma.$transaction(async (t) => {
    const updated = await t.user.update({ where: { id: userId }, data, include: USER_INCLUDE });
    await audit(t, {
      actor: { id: userId },
      subjectUserId: userId,
      action: "profile.updated",
      entityType: "user",
      entityId: userId,
      divisionId: updated.divisionId,
      before: sanitizeSnapshot(before),
      after: sanitizeSnapshot(updated),
      request: auditRequest(info),
    });
    return updated;
  });
  return toPublicUser(after);
}
