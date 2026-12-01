// Route handler wrapper: consistent JSON, safe errors, origin check for mutations, rate limiting.
import { NextResponse, connection, type NextRequest } from "next/server";
import { ZodError, type ZodType } from "zod";
import { Prisma } from "@prisma/client";
import { rateLimit, type RateLimitPolicy } from "@/lib/security/rate-limit";
import { reportError } from "@/lib/observability/logger";

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;
  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (m: string, d?: unknown) => new ApiError(400, "bad_request", m, d);
export const unauthorized = (m = "Sign in to continue.") => new ApiError(401, "unauthenticated", m);
export const forbidden = (m = "You do not have permission to perform this action.") => new ApiError(403, "forbidden", m);
export const notFound = (m = "Not found.") => new ApiError(404, "not_found", m);
export const conflict = (m: string) => new ApiError(409, "conflict", m);

export function ok<T>(data: T, status = 200, headers?: Record<string, string>) {
  return NextResponse.json({ data }, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

export function paginated<T>(data: T[], total: number, page: number, pageSize: number) {
  return NextResponse.json({ data, total, page, pageSize }, { headers: { "Cache-Control": "no-store" } });
}

type Handler<Ctx> = (req: NextRequest, ctx: Ctx) => Promise<Response | NextResponse>;

type Options = {
  /** Apply rate limiting (policy key is suffixed with the user id or IP). */
  rateLimit?: RateLimitPolicy;
};

function clientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown").slice(0, 64);
}

function sameOrigin(req: NextRequest): boolean {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return true;
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("x-requested-with") === "zirah"; // allow same-origin fetch without Origin
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}

export function withApi<Ctx>(handler: Handler<Ctx>, opts: Options = {}): Handler<Ctx> {
  return async (req, ctx) => {
    // API routes are per-request by design: opt out of prerendering (the
    // cacheComponents-compatible replacement for `export const dynamic`).
    await connection();
    if (!sameOrigin(req)) {
      return NextResponse.json({ error: { code: "csrf", message: "Cross-origin request refused." } }, { status: 403 });
    }
    try {
      if (opts.rateLimit) {
        const key = opts.rateLimit.key(req);
        const r = await rateLimit(`${key}:${clientIp(req)}`, opts.rateLimit);
        if (!r.allowed) {
          return NextResponse.json(
            { error: { code: "rate_limited", message: "Too many requests. Try again later." } },
            { status: 429, headers: { "Retry-After": String(Math.ceil((r.resetAt - Date.now()) / 1000)) } },
          );
        }
      }
      return await handler(req, ctx);
    } catch (err) {
      return toErrorResponse(err, req);
    }
  };
}

export function toErrorResponse(err: unknown, req?: NextRequest): NextResponse {
  if (err instanceof ApiError) {
    return NextResponse.json({ error: { code: err.code, message: err.message, ...(err.details !== undefined ? { details: err.details } : {}) } }, { status: err.status });
  }
  if (err instanceof ZodError) {
    return NextResponse.json({ error: { code: "validation_error", message: "Check the highlighted fields.", details: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })) } }, { status: 422 });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") return NextResponse.json({ error: { code: "conflict", message: "A record with these unique values already exists." } }, { status: 409 });
    if (err.code === "P2025") return NextResponse.json({ error: { code: "not_found", message: "Not found." } }, { status: 404 });
  }
  const requestId = reportError("api.unhandled", err, {
    method: req?.method,
    path: req?.nextUrl?.pathname,
  });
  return NextResponse.json(
    { error: { code: "internal_error", message: "Something went wrong. Please try again.", details: { requestId } } },
    { status: 500 },
  );
}

/** Parses a JSON body; throws ApiError(400) for invalid JSON and ApiError(422) for schema failures. */
export async function parseBody<S extends ZodType>(req: NextRequest, schema: S): Promise<S["_output"]> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw badRequest("Request body must be valid JSON.");
  }
  return schema.parse(raw);
}

/** Parses query string parameters against a schema. */
export function parseQuery<S extends ZodType>(req: NextRequest, schema: S): S["_output"] {
  const params = Object.fromEntries(req.nextUrl.searchParams.entries());
  return schema.parse(params);
}
