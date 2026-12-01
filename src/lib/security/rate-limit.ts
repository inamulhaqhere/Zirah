// Fixed-window rate limiter backed by a shared Postgres table.
//
// A per-process Map is only correct while a single instance serves every request; on
// serverless hosting each invocation can be a fresh instance, so the counter lives in
// the database where all instances see the same value. The in-process map stays as a
// fallback: if the database is unreachable the limiter still throttles instead of
// failing open (and the call sites keep working).
import { prisma } from "@/lib/db/client";

export type RateLimitPolicy = { limit: number; windowMs: number; key: (req: { headers: Headers; nextUrl?: URL; method?: string }) => string };

export type RateLimitResult = { allowed: boolean; remaining: number; resetAt: number };

type Bucket = { count: number; resetAt: number };
const fallbackBuckets = new Map<string, Bucket>();
/** Logged once per process so a database outage does not flood the logs. */
let fallbackLogged = false;

function fallbackLimit(key: string, policy: { limit: number; windowMs: number }): RateLimitResult {
  const now = Date.now();
  let b = fallbackBuckets.get(key);
  if (!b || b.resetAt <= now) {
    b = { count: 0, resetAt: now + policy.windowMs };
    fallbackBuckets.set(key, b);
  }
  b.count += 1;
  if (fallbackBuckets.size > 10_000) {
    for (const [k, v] of fallbackBuckets) if (v.resetAt <= now) fallbackBuckets.delete(k);
  }
  return { allowed: b.count <= policy.limit, remaining: Math.max(0, policy.limit - b.count), resetAt: b.resetAt };
}

/**
 * Counts one hit against `key` and answers whether it is still inside the window.
 * The increment is a single statement, so concurrent requests cannot both read the
 * old count and each be allowed an extra attempt.
 */
export async function rateLimit(key: string, policy: { limit: number; windowMs: number }): Promise<RateLimitResult> {
  const now = new Date();
  const resetAt = new Date(now.getTime() + policy.windowMs);
  try {
    const rows = await prisma.$queryRaw<{ count: number; resetAt: Date }[]>`
      INSERT INTO "RateLimitBucket" ("key", "count", "resetAt")
      VALUES (${key}, 1, ${resetAt})
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN "RateLimitBucket"."resetAt" <= ${now} THEN 1 ELSE "RateLimitBucket"."count" + 1 END,
        "resetAt" = CASE WHEN "RateLimitBucket"."resetAt" <= ${now} THEN ${resetAt} ELSE "RateLimitBucket"."resetAt" END
      RETURNING "count", "resetAt"
    `;
    const row = rows[0];
    if (!row) return fallbackLimit(key, policy);
    const count = Number(row.count);
    const windowEnd = new Date(row.resetAt).getTime();
    return { allowed: count <= policy.limit, remaining: Math.max(0, policy.limit - count), resetAt: windowEnd };
  } catch (error) {
    if (!fallbackLogged) {
      fallbackLogged = true;
      console.error("[rate-limit] shared store unavailable, using in-process counters:", error instanceof Error ? error.message : error);
    }
    return fallbackLimit(key, policy);
  }
}

/** Limiter for login / password endpoints keyed by account identifier. */
export async function authRateLimit(identifier: string, ip: string): Promise<RateLimitResult> {
  return rateLimit(`auth:${identifier}:${ip}`, { limit: 8, windowMs: 15 * 60 * 1000 });
}

/** Removes buckets whose window has passed. Called from the daily cron. */
export async function purgeRateLimitBuckets(now = new Date()): Promise<number> {
  const { count } = await prisma.rateLimitBucket.deleteMany({ where: { resetAt: { lte: now } } });
  return count;
}
