// Divisions: list and edit (name, description, language requirement, active flag).
import { prisma } from "@/lib/db/client";
import { ApiError, notFound } from "@/lib/api/handler";
import { assertDivisionAccess, divisionScope, type SessionUser } from "@/lib/rbac/guard";
import { audit, sanitizeSnapshot } from "@/lib/audit/index";
import { auditRequest, type ClientInfo } from "@/lib/api/request";

const DIVISION_SELECT = { id: true, code: true, name: true, description: true, languageRequirement: true, isActive: true, createdAt: true, updatedAt: true, _count: { select: { users: true, courses: true, batches: true } } } as const;
type DivisionRow = { id: string; code: string; name: string; description: string | null; languageRequirement: string | null; isActive: boolean; createdAt: Date; updatedAt: Date; _count: { users: number; courses: number; batches: number } };

function present(row: DivisionRow) {
  return { id: row.id, code: row.code, name: row.name, description: row.description, languageRequirement: row.languageRequirement, isActive: row.isActive, createdAt: row.createdAt, updatedAt: row.updatedAt, userCount: row._count.users, courseCount: row._count.courses, batchCount: row._count.batches };
}

/** Non-super administrators only see the divisions they are assigned to. */
export async function listDivisions(actor: SessionUser) {
  const scope = divisionScope(actor);
  const rows = await prisma.division.findMany({ where: scope ? { id: { in: scope } } : {}, select: DIVISION_SELECT, orderBy: { code: "asc" } });
  return rows.map(present);
}

export async function updateDivision(
  actor: SessionUser,
  code: string,
  input: { name?: string; description?: string | null; languageRequirement?: string | null; isActive?: boolean },
  info: ClientInfo,
) {
  const before = await prisma.division.findUnique({ where: { code: code as "NATIONAL" | "INTERNATIONAL" }, select: DIVISION_SELECT });
  if (!before) throw notFound("Division not found.");
  assertDivisionAccess(actor, before.id);
  // Deactivating a division closes registration and hides its courses; only the Super Administrator may do that.
  if (input.isActive === false && actor.roleKey !== "SUPER_ADMIN") throw new ApiError(403, "forbidden", "Only a Super Administrator can deactivate a division.");

  const after = await prisma.$transaction(async (t) => {
    const updated = await t.division.update({
      where: { code: before.code },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.languageRequirement !== undefined ? { languageRequirement: input.languageRequirement } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
      select: DIVISION_SELECT,
    });
    await audit(t, {
      actor,
      action: "division.updated",
      entityType: "division",
      entityId: before.id,
      divisionId: before.id,
      before: sanitizeSnapshot(present(before)),
      after: sanitizeSnapshot(present(updated)),
      request: auditRequest(info),
    });
    return updated;
  });
  return present(after);
}
