// System settings with per-key validation. Only known keys are writable; values are stored as JSON.
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { ApiError } from "@/lib/api/handler";
import type { SessionUser } from "@/lib/rbac/guard";
import { audit } from "@/lib/audit/index";
import { auditRequest, type ClientInfo } from "@/lib/api/request";
import { ATTENDANCE_POLICY_KEY, DEFAULT_ATTENDANCE_POLICY } from "@/lib/db/seed-base";
import { attendancePolicySchema, certificateTemplateSchema, DEFAULT_CERTIFICATE_TEMPLATE, platformSettingSchema } from "@/lib/validation/admin";
import { DEFAULT_PAYMENT_ACCOUNTS, paymentAccountsSchema } from "@/lib/validation/payment-accounts";

const SETTING_DEFINITIONS: Record<string, { description: string; schema: z.ZodType; defaultValue: unknown }> = {
  [ATTENDANCE_POLICY_KEY]: {
    description: "Presence-to-attendance thresholds applied when a class session ends.",
    schema: attendancePolicySchema,
    defaultValue: DEFAULT_ATTENDANCE_POLICY,
  },
  platform: {
    description: "Public-facing platform details (application name, support email).",
    schema: platformSettingSchema,
    defaultValue: { appName: "ZIRAH Academy", supportEmail: null },
  },
  certificate_template: {
    description: "Heading, wording, accent colour and layout of every issued certificate PDF.",
    schema: certificateTemplateSchema,
    defaultValue: DEFAULT_CERTIFICATE_TEMPLATE,
  },
  maintenance: {
    description: "Maintenance notice shown across the public site while work is in progress.",
    schema: z.object({
      enabled: z.boolean().default(false),
      title: z.string().trim().min(3).max(90).default("We are upgrading the site"),
      message: z.string().trim().min(3).max(500).default("The site is under maintenance. We will notify you shortly."),
      until: z.string().trim().max(40).nullable().optional(),
      allowStaff: z.boolean().default(true),
    }),
    defaultValue: {
      enabled: false,
      title: "We are upgrading the site",
      message: "The site is under maintenance. We will notify you shortly.",
      until: null,
      allowStaff: true,
    },
  },
  payment_accounts: {
    description: "The academy's own bank accounts, shown to applicants and students when a fee is due.",
    schema: paymentAccountsSchema,
    defaultValue: DEFAULT_PAYMENT_ACCOUNTS,
  },
};

export type SettingKey = keyof typeof SETTING_DEFINITIONS;

export function assertSettingKey(key: string): asserts key is SettingKey {
  if (!Object.hasOwn(SETTING_DEFINITIONS, key)) throw new ApiError(422, "unsupported_setting", "Unknown settings key.", [{ path: "key", message: "Unknown settings key." }]);
}

/** Typed read for services that depend on a setting; falls back to the documented default. */
export async function readSetting<K extends SettingKey>(key: K): Promise<unknown> {
  const row = await prisma.systemSetting.findUnique({ where: { key } });
  return row ? row.value : SETTING_DEFINITIONS[key].defaultValue;
}

export async function getSettings() {
  const rows = await prisma.systemSetting.findMany({ include: { updatedBy: { select: { id: true, firstName: true, lastName: true } } } });
  const byKey = new Map(rows.map((r) => [r.key, r]));
  return Object.entries(SETTING_DEFINITIONS).map(([key, def]) => {
    const row = byKey.get(key);
    return {
      key,
      value: row ? row.value : def.defaultValue,
      description: row?.description ?? def.description,
      isDefault: !row,
      updatedAt: row?.updatedAt ?? null,
      updatedBy: row?.updatedBy ?? null,
    };
  });
}

export async function updateSetting(actor: SessionUser, key: string, value: unknown, info: ClientInfo) {
  assertSettingKey(key);
  const def = SETTING_DEFINITIONS[key];
  const parsed = def.schema.safeParse(value);
  if (!parsed.success) throw new ApiError(422, "validation_error", "Invalid setting value.", parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })));
  const before = await prisma.systemSetting.findUnique({ where: { key }, select: { value: true } });
  const row = await prisma.$transaction(async (t) => {
    const saved = await t.systemSetting.upsert({
      where: { key },
      update: { value: parsed.data as Prisma.InputJsonValue, updatedById: actor.id },
      create: { key, value: parsed.data as Prisma.InputJsonValue, description: def.description, updatedById: actor.id },
    });
    await audit(t, {
      actor,
      action: "settings.updated",
      entityType: "system_setting",
      entityId: key,
      before: { key, value: before ? before.value : def.defaultValue },
      after: { key, value: saved.value },
      request: auditRequest(info),
    });
    return saved;
  });
  return { key: row.key, value: row.value, description: row.description, updatedAt: row.updatedAt };
}
