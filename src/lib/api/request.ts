// Request helpers shared by API routes: client metadata, JSON responses, path params and list queries.
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { badRequest } from "@/lib/api/handler";

export type ClientInfo = { ip: string | null; userAgent: string | null; headers: Headers | null };
export type AuditRequest = { headers: Headers } | null;

export function clientInfo(req: NextRequest): ClientInfo {
  const fwd = req.headers.get("x-forwarded-for");
  const ip = (fwd?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || null)?.slice(0, 64) ?? null;
  return { ip, userAgent: req.headers.get("user-agent")?.slice(0, 512) ?? null, headers: req.headers };
}

export const auditRequest = (info: ClientInfo): AuditRequest => (info.headers ? { headers: info.headers } : null);

/** Returns a copy of `obj` without `keys` — used to strip secrets and internal columns before responding. */
export function omit<T extends object, K extends keyof T>(obj: T, keys: readonly K[]): Omit<T, K> {
  const out = { ...obj };
  for (const k of keys) delete out[k];
  return out;
}

/** JSON response that must never be cached (authenticated or account-related data). */
export function jsonResponse(data: unknown, status = 200, headers: Record<string, string> = {}) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

export async function pathParam(ctx: { params: Promise<Record<string, string | string[]>> }, name = "id"): Promise<string> {
  const value = (await ctx.params)[name];
  if (typeof value !== "string" || !value) throw badRequest(`Missing path parameter "${name}".`);
  return value;
}

// ---------- Lists: page, pageSize (≤100), q + endpoint-specific filters ----------

const pageField = z.coerce.number().int().min(1).max(1_000_000).optional();
const pageSizeField = z.coerce.number().int().min(1).max(100).optional();
const qField = z.string().trim().max(100).optional();

export const optionalDate = z
  .string()
  .trim()
  .refine((v) => !Number.isNaN(Date.parse(v)), "Invalid date")
  .transform((v) => new Date(v))
  .optional();

type ListShape = { page: typeof pageField; pageSize: typeof pageSizeField; q: typeof qField };

export function listSchema<S extends z.ZodRawShape>(shape: S) {
  return z.object({ page: pageField, pageSize: pageSizeField, q: qField, ...shape });
}

export type ListQuery<S extends z.ZodRawShape> = z.output<z.ZodObject<ListShape & S>>;

/** Parses the query string, ignoring empty values so `?page=&status=` behaves like no filter. */
export function parseList<S extends z.ZodRawShape>(req: NextRequest, schema: z.ZodObject<ListShape & S>): ListQuery<S> {
  const params: Record<string, string> = {};
  for (const [k, v] of req.nextUrl.searchParams.entries()) if (v !== "") params[k] = v;
  return schema.parse(params) as ListQuery<S>;
}

export function paging(q: { page?: number; pageSize?: number }) {
  const page = q.page ?? 1;
  const pageSize = q.pageSize ?? 20;
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}

export const contains = (q: string | undefined) => (q ? { contains: q, mode: "insensitive" as const } : undefined);
