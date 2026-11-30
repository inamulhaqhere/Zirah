// AI feature settings: administrator-controlled, disabled by default, and never a home for API keys.
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { ApiError } from "@/lib/api/handler";
import type { SessionUser } from "@/lib/rbac/guard";
import { audit } from "@/lib/audit/index";
import { auditRequest, type ClientInfo } from "@/lib/api/request";
import { AI_FEATURE_KEYS, AI_FEATURES, apiKeyEnvVar } from "@/lib/ai/features";

const KEY_NAME_PATTERN = /(^|_)(api_?key|secret|password|passwd|credential|token|authorization)/i;
const KEY_NAME_HINT = /secret|password|passwd|credential/i;
const KEY_VALUE_PATTERN = /^(sk-|sk-ant-|AIza|ghp_|xai-|Bearer\s)/;

/** Finds any config entry that looks like a credential, by key name or by value shape. */
export function findCredentialPaths(value: unknown, path = ""): string[] {
  if (Array.isArray(value)) return value.flatMap((item, i) => findCredentialPaths(item, `${path}[${i}]`));
  if (value && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).flatMap(([k, v]) => [
      ...(KEY_NAME_PATTERN.test(k) || KEY_NAME_HINT.test(k) ? [`${path}${k}`] : []),
      ...findCredentialPaths(v, `${path}${k}.`),
    ]);
  }
  if (typeof value === "string" && KEY_VALUE_PATTERN.test(value)) return [path.replace(/\.$/, "")];
  return [];
}

/** Creates the default (disabled) row for any feature of the catalogue that has none yet. */
async function ensureDefaults(): Promise<void> {
  await prisma.aiFeatureSetting.createMany({ data: AI_FEATURE_KEYS.map((key) => ({ key, isEnabled: false, provider: "none", requiresHumanReview: true })), skipDuplicates: true });
}

function present(row: { key: string; isEnabled: boolean; provider: string; model: string | null; requiresHumanReview: boolean; config: unknown; updatedAt: Date; updatedById: string | null }) {
  const feature = AI_FEATURES[row.key as (typeof AI_FEATURE_KEYS)[number]];
  return {
    key: row.key,
    name: feature?.name ?? row.key,
    description: feature?.description ?? null,
    isEnabled: row.isEnabled,
    provider: row.provider,
    model: row.model,
    requiresHumanReview: row.requiresHumanReview,
    config: row.config,
    // Name of the environment variable the provider reads its key from; the key itself never reaches the database.
    apiKeyEnvVar: apiKeyEnvVar(row.provider),
    apiKeyConfigured: !!(process.env[apiKeyEnvVar(row.provider)] && row.provider !== "none"),
    updatedAt: row.updatedAt,
    updatedById: row.updatedById,
  };
}

export async function listAiSettings() {
  await ensureDefaults();
  const rows = await prisma.aiFeatureSetting.findMany({ orderBy: { key: "asc" } });
  const byKey = new Map(rows.map((r) => [r.key, r]));
  return AI_FEATURE_KEYS.map((key) =>
    present(
      byKey.get(key) ?? { key, isEnabled: false, provider: "none", model: null, requiresHumanReview: true, config: {}, updatedAt: new Date(0), updatedById: null },
    ),
  );
}

export async function updateAiSetting(
  actor: SessionUser,
  key: string,
  input: { isEnabled: boolean; provider: string; model?: string | null; requiresHumanReview: true; config: Record<string, unknown> },
  info: ClientInfo,
) {
  if (!AI_FEATURE_KEYS.includes(key as (typeof AI_FEATURE_KEYS)[number])) throw new ApiError(404, "not_found", "Unknown AI feature.");
  await ensureDefaults();
  const envVar = apiKeyEnvVar(input.provider);
  const config = { ...(input.config ?? {}) };
  // `apiKeyEnvVar` is a reference, not a secret, so it is the one credential-looking key that may be stored.
  if (input.provider !== "none") config.apiKeyEnvVar = envVar;
  const offending = findCredentialPaths(config).filter((p) => p !== "apiKeyEnvVar");
  if (offending.length) {
    throw new ApiError(422, "secret_not_allowed", "API keys are supplied through server environment variables and cannot be stored in settings.", offending.map((path) => ({ path: `config.${path}`, message: "Remove this value; reference the environment variable instead." })));
  }
  if (input.isEnabled && input.provider === "none") {
    throw new ApiError(422, "provider_required", "Choose a provider before enabling an AI feature.", [{ path: "provider", message: "Choose a provider before enabling an AI feature." }]);
  }
  if (input.isEnabled && input.provider !== "none" && !process.env[envVar]) {
    throw new ApiError(422, "api_key_missing", `Set the ${envVar} environment variable before enabling this feature.`, [{ path: "provider", message: `${envVar} is not set on the server.` }]);
  }

  const before = await prisma.aiFeatureSetting.findUnique({ where: { key } });
  const row = await prisma.$transaction(async (t) => {
    const saved = await t.aiFeatureSetting.upsert({
      where: { key },
      update: { isEnabled: input.isEnabled, provider: input.provider, model: input.model?.trim() || null, requiresHumanReview: true, config: config as Prisma.InputJsonValue, updatedById: actor.id },
      create: { key, isEnabled: input.isEnabled, provider: input.provider, model: input.model?.trim() || null, requiresHumanReview: true, config: config as Prisma.InputJsonValue, updatedById: actor.id },
    });
    await audit(t, {
      actor,
      action: "ai.settings_updated",
      entityType: "ai_feature_setting",
      entityId: key,
      before: before ? { isEnabled: before.isEnabled, provider: before.provider, model: before.model, requiresHumanReview: before.requiresHumanReview, config: before.config } : null,
      after: { isEnabled: saved.isEnabled, provider: saved.provider, model: saved.model, requiresHumanReview: saved.requiresHumanReview, config: saved.config },
      request: auditRequest(info),
    });
    return saved;
  });
  return present(row);
}
