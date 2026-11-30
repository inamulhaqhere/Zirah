// Audit log writer. Every sensitive write passes through here with before/after snapshots.
import type { Prisma } from "@prisma/client";
import type { Tx } from "@/lib/db/client";
import type { SessionUser } from "@/lib/auth/session";

export type AuditInput = {
  actor: Pick<SessionUser, "id"> | { id: string } | null;
  action: string; // e.g. "attendance.correct"
  entityType: string;
  entityId?: string | null;
  divisionId?: string | null;
  subjectUserId?: string | null;
  before?: unknown;
  after?: unknown;
  request?: { headers: Headers } | null;
};

export function clientMeta(req?: { headers: Headers } | null) {
  if (!req) return { ipAddress: null, userAgent: null };
  const fwd = req.headers.get("x-forwarded-for");
  return {
    ipAddress: (fwd?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || null)?.slice(0, 64) ?? null,
    userAgent: req.headers.get("user-agent")?.slice(0, 512) ?? null,
  };
}

function toJson(v: unknown): Prisma.InputJsonValue | undefined {
  if (v === undefined) return undefined;
  try {
    return JSON.parse(JSON.stringify(v ?? null)) as Prisma.InputJsonValue;
  } catch {
    return { unparsable: true } as Prisma.InputJsonValue;
  }
}

export async function audit(db: Tx, input: AuditInput): Promise<void> {
  const meta = clientMeta(input.request);
  await db.auditLog.create({
    data: {
      actorId: input.actor?.id ?? null,
      subjectUserId: input.subjectUserId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      divisionId: input.divisionId ?? null,
      before: toJson(input.before),
      after: toJson(input.after),
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    },
  });
}

/** Strips secrets/PII fields from snapshots before they are stored. */
export function sanitizeSnapshot<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const { passwordHash, password, token, tokenHash, csrfSecret, secret, apiKey, ...rest } = obj as Record<string, unknown>;
  void passwordHash; void password; void token; void tokenHash; void csrfSecret; void secret; void apiKey;
  return rest;
}
