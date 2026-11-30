// Base reference data: permissions, roles, divisions and default (disabled) AI feature rows.
// Called from seeding and from the setup/register/login paths so the catalogue always exists.
import type { Prisma, RoleKey } from "@prisma/client";
import { prisma, txScope, type Tx } from "@/lib/db/client";
import { ALL_PERMISSION_KEYS, PERMISSIONS, ROLE_PERMISSIONS } from "@/lib/rbac/permissions";
import { AI_FEATURE_KEYS } from "@/lib/ai/features";

export const DIVISION_SEED: { code: Prisma.DivisionCreateInput["code"]; name: string; description: string; languageRequirement: string | null }[] = [
  {
    code: "NATIONAL",
    name: "National Division",
    description: "Programmes delivered for students based in Pakistan.",
    languageRequirement: null,
  },
  {
    code: "INTERNATIONAL",
    name: "International Division",
    description: "Programmes delivered in English for international students and overseas Pakistanis.",
    languageRequirement: "English — spoken and written proficiency (e.g., IELTS 6.0 or equivalent)",
  },
];

export const ROLE_SEED: Record<RoleKey, { name: string; description: string }> = {
  SUPER_ADMIN: { name: "Super Administrator", description: "Full control over both divisions. Assigned only during bootstrap." },
  ACADEMIC_MANAGER: { name: "Academic Manager", description: "Manages academics, staff and students within the assigned division." },
  MENTOR: { name: "Mentor", description: "Teaches assigned batches, grades and reviews student progress." },
  STUDENT: { name: "Student", description: "Enrols in courses and attends sessions." },
};

export const ATTENDANCE_POLICY_KEY = "attendance.policy";
export const DEFAULT_ATTENDANCE_POLICY = { minPresentRatio: 0.7, minPartialRatio: 0.4, lateGraceMinutes: 10, maxHeartbeatGapSeconds: 45 };

/**
 * Idempotent: inserts anything missing, never overwrites administrator edits
 * (role permission sets are only written for a role that has none yet).
 */
export async function syncBaseData(db: Tx = prisma): Promise<void> {
  await txScope(db).run(async (t) => {
    for (const [key, description] of Object.entries(PERMISSIONS)) {
      await t.permission.upsert({ where: { key }, update: { description }, create: { key, description } });
    }
    for (const [key, def] of Object.entries(ROLE_SEED) as [RoleKey, (typeof ROLE_SEED)[RoleKey]][]) {
      const role = await t.role.upsert({
        where: { key },
        update: { name: def.name, description: def.description },
        create: { key, name: def.name, description: def.description, isSystem: true },
      });
      if ((await t.rolePermission.count({ where: { roleId: role.id } })) === 0) {
        const keys = ROLE_PERMISSIONS[key];
        const perms = await t.permission.findMany({ where: { key: { in: [...keys] } }, select: { id: true } });
        if (perms.length) await t.rolePermission.createMany({ data: perms.map((p) => ({ roleId: role.id, permissionId: p.id })), skipDuplicates: true });
      }
    }
    for (const d of DIVISION_SEED) {
      await t.division.upsert({ where: { code: d.code }, update: {}, create: { code: d.code, name: d.name, description: d.description, languageRequirement: d.languageRequirement } });
    }
    await t.aiFeatureSetting.createMany({
      data: AI_FEATURE_KEYS.map((key) => ({ key, isEnabled: false, provider: "none", requiresHumanReview: true })),
      skipDuplicates: true,
    });
    await t.systemSetting.upsert({
      where: { key: ATTENDANCE_POLICY_KEY },
      update: {},
      create: { key: ATTENDANCE_POLICY_KEY, value: DEFAULT_ATTENDANCE_POLICY, description: "Presence-to-attendance thresholds applied when a class session ends." },
    });
  });
}

let verified = false;
let inflight: Promise<void> | null = null;

/**
 * Cheap per-process guard so request paths do not re-check the catalogue on every call.
 * Concurrent callers share one synchronisation instead of racing each other.
 */
export async function ensureBaseData(): Promise<void> {
  if (verified) return;
  if (!inflight) {
    inflight = (async () => {
      const [permCount, roleCount, divCount, aiCount] = await Promise.all([
        prisma.permission.count(),
        prisma.role.count(),
        prisma.division.count(),
        prisma.aiFeatureSetting.count(),
      ]);
      const complete = permCount >= ALL_PERMISSION_KEYS.length && roleCount >= Object.keys(ROLE_SEED).length && divCount >= DIVISION_SEED.length && aiCount >= AI_FEATURE_KEYS.length;
      if (!complete) await syncBaseData();
      else verified = true;
    })().finally(() => {
      inflight = null;
    });
  }
  await inflight;
}
