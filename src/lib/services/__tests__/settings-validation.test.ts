// Integration tests for administrator-controlled settings: nothing secret can be stored, invalid policies are rejected.
// Uses the real local database; restores the touched settings rows and removes its own audit entries afterwards.
import { PrismaClient, type Prisma } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { omit } from "@/lib/api/request";
import { assertPasswordStrength } from "@/lib/services/auth-shared";
import { listAiSettings, updateAiSetting } from "@/lib/services/admin-ai";
import { ATTENDANCE_POLICY_KEY, DEFAULT_ATTENDANCE_POLICY } from "@/lib/db/seed-base";
import { getSettings, updateSetting } from "@/lib/services/admin-settings";
import type { SessionUser } from "@/lib/auth/session";

const prisma = new PrismaClient();
const info = { ip: "127.0.0.1", userAgent: "integration-test", headers: null };
const statusOf = async (fn: () => Promise<unknown>) => {
  try {
    await fn();
    return { status: 200, code: null };
  } catch (e) {
    const err = e as { status?: number; code?: string };
    return { status: err.status ?? -1, code: err.code ?? null };
  }
};
const validPolicy = { minPresentRatio: 0.7, minPartialRatio: 0.4, lateGraceMinutes: 10, maxHeartbeatGapSeconds: 45 };
const aiInput = { isEnabled: false, provider: "ollama", requiresHumanReview: true as const, config: { baseUrl: "http://127.0.0.1:11434" } };

let admin: SessionUser;
let actorId: string;
let previousAi: { isEnabled: boolean; provider: string; model: string | null; requiresHumanReview: boolean; config: unknown } | null;
let previousPolicy: unknown;
let previousPolicyDescription: string;

beforeAll(async () => {
  const role = await prisma.role.findUniqueOrThrow({ where: { key: "SUPER_ADMIN" } });
  const row = await prisma.user.create({
    data: { email: `settings-test-${Date.now().toString(36)}@example.test`, passwordHash: "scrypt$integration-test$not-a-real-login", firstName: "Settings", lastName: "Test", roleId: role.id },
    include: { role: { select: { key: true } }, division: { select: { code: true, name: true } } },
  });
  actorId = row.id;
  admin = { ...omit(row, ["passwordHash", "role"]), roleKey: "SUPER_ADMIN", extraPermissionKeys: [], rolePermissionKeys: [], divisionCode: null, divisionIds: [] };
  const aiRow = await prisma.aiFeatureSetting.findUnique({ where: { key: "reports" } });
  previousAi = aiRow ? { isEnabled: aiRow.isEnabled, provider: aiRow.provider, model: aiRow.model, requiresHumanReview: aiRow.requiresHumanReview, config: aiRow.config } : null;
  const policyRow = await prisma.systemSetting.findUnique({ where: { key: ATTENDANCE_POLICY_KEY } });
  previousPolicy = policyRow?.value ?? DEFAULT_ATTENDANCE_POLICY;
  previousPolicyDescription = policyRow?.description ?? "Presence-to-attendance thresholds applied when a class session ends.";
});

afterAll(async () => {
  if (previousAi) {
    await prisma.aiFeatureSetting.upsert({
      where: { key: "reports" },
      create: { key: "reports", ...previousAi, config: previousAi.config as Prisma.InputJsonValue },
      update: { ...previousAi, config: previousAi.config as Prisma.InputJsonValue, updatedById: null },
    });
  } else {
    await prisma.aiFeatureSetting.deleteMany({ where: { key: "reports" } });
  }
  await prisma.systemSetting.upsert({
    where: { key: ATTENDANCE_POLICY_KEY },
    create: { key: ATTENDANCE_POLICY_KEY, value: previousPolicy as Prisma.InputJsonValue, description: previousPolicyDescription },
    update: { value: previousPolicy as Prisma.InputJsonValue, updatedById: null },
  });
  await prisma.auditLog.deleteMany({ where: { actorId } });
  await prisma.user.delete({ where: { id: actorId } });
  await prisma.$disconnect();
});

describe("password policy", () => {
  /** Runs a synchronous guard and returns the error it threw, or null when it accepted the input. */
  const rejection = (fn: () => unknown) => {
    try {
      fn();
      return null;
    } catch (e) {
      return e as { status: number; code: string; details?: { message: string }[] };
    }
  };

  it("rejects weak passwords with 422 weak_password", () => {
    const weak: Record<string, string> = {
      "short1!A": "at least 10 characters",
      "alllowercase1!": "uppercase",
      "ALLUPPERCASE1!": "lowercase",
      NoSymbolsHere123: "symbol",
      "NoNumbersHere!!": "number",
      "Password123!": "too common",
    };
    for (const [password, expectedMessage] of Object.entries(weak)) {
      const err = rejection(() => assertPasswordStrength(password, "someone@example.test"));
      expect(err, password).not.toBeNull();
      expect(err?.status).toBe(422);
      expect(err?.code).toBe("weak_password");
      expect(err?.details?.some((d) => d.message.toLowerCase().includes(expectedMessage))).toBe(true);
    }
  });

  it("rejects a password containing the email local part", () => {
    const err = rejection(() => assertPasswordStrength("Someone2026!x", "someone@example.test"));
    expect(err?.code).toBe("weak_password");
    expect(err?.details?.some((d) => d.message.includes("email address"))).toBe(true);
  });

  it("accepts a strong password", () => {
    expect(rejection(() => assertPasswordStrength("Correct-Horse-9-Battery!"))).toBeNull();
  });
});

describe("attendance policy settings", () => {
  it("saves a valid policy and returns it", async () => {
    const saved = await updateSetting(admin, ATTENDANCE_POLICY_KEY, validPolicy, info);
    expect(saved.value).toEqual(validPolicy);
    expect((await getSettings()).find((s) => s.key === ATTENDANCE_POLICY_KEY)?.value).toEqual(validPolicy);
  });

  it("rejects a partial ratio that is not lower than the present ratio", async () => {
    const r = await statusOf(() => updateSetting(admin, ATTENDANCE_POLICY_KEY, { ...validPolicy, minPartialRatio: 0.8 }, info));
    expect(r.status).toBe(422);
    expect(r.code).toBe("validation_error");
  });

  it("rejects values outside the allowed ranges and unknown keys", async () => {
    expect((await statusOf(() => updateSetting(admin, ATTENDANCE_POLICY_KEY, { ...validPolicy, lateGraceMinutes: 600 }, info))).status).toBe(422);
    expect((await statusOf(() => updateSetting(admin, "whatever", {}, info))).code).toBe("unsupported_setting");
  });

  it("writes an audit entry with before/after for the change", async () => {
    await updateSetting(admin, ATTENDANCE_POLICY_KEY, { ...validPolicy, lateGraceMinutes: 15 }, info);
    const entry = await prisma.auditLog.findFirst({ where: { actorId, action: "settings.updated" }, orderBy: { createdAt: "desc" } });
    expect(entry?.entityId).toBe(ATTENDANCE_POLICY_KEY);
    expect(entry?.after).toEqual({ key: ATTENDANCE_POLICY_KEY, value: { ...validPolicy, lateGraceMinutes: 15 } });
  });
});

describe("AI feature settings", () => {
  it("exposes eight features, all disabled and requiring human review, without any key material", async () => {
    const features = await listAiSettings();
    expect(features).toHaveLength(8);
    expect(features.every((f) => f.isEnabled === false && f.requiresHumanReview === true)).toBe(true);
    expect(JSON.stringify(features)).not.toMatch(/sk-[A-Za-z0-9]{8,}/);
  });

  it("refuses to store anything that looks like an API key", async () => {
    const r = await statusOf(() => updateAiSetting(admin, "reports", { ...aiInput, config: { apiKey: "sk-abcdefghijklmnopqrstuvwxyz0123456789" } }, info));
    expect(r).toMatchObject({ status: 422, code: "secret_not_allowed" });
    // Nothing was persisted, under any key.
    const row = await prisma.aiFeatureSetting.findUnique({ where: { key: "reports" } });
    expect(JSON.stringify(row?.config ?? {})).not.toContain("sk-");
  });

  it("refuses to enable a feature without a provider", async () => {
    const r = await statusOf(() => updateAiSetting(admin, "reports", { isEnabled: true, provider: "none", requiresHumanReview: true, config: {} }, info));
    expect(r).toMatchObject({ status: 422, code: "provider_required" });
  });

  it("saves a valid disabled setting and reports the env var name instead of a key", async () => {
    const saved = await updateAiSetting(admin, "reports", aiInput, info);
    expect(saved).toMatchObject({ key: "reports", isEnabled: false, provider: "ollama", requiresHumanReview: true });
    expect(saved.apiKeyEnvVar).toBe("AI_OLLAMA_API_KEY");
    expect(saved).not.toHaveProperty("apiKey");
  });

  it("rejects unknown features", async () => {
    expect((await statusOf(() => updateAiSetting(admin, "not-a-feature", aiInput, info))).status).toBe(404);
  });
});
