// Fixed-window in-memory rate limiter. Suitable for a single app instance; use a shared store for multi-instance deployments.
export type RateLimitPolicy = { limit: number; windowMs: number; key: (req: { headers: Headers; nextUrl?: URL; method?: string }) => string };

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

export function rateLimit(key: string, policy: { limit: number; windowMs: number }): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  let b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    b = { count: 0, resetAt: now + policy.windowMs };
    buckets.set(key, b);
  }
  b.count += 1;
  if (buckets.size > 10_000) {
    for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
  }
  return { allowed: b.count <= policy.limit, remaining: Math.max(0, policy.limit - b.count), resetAt: b.resetAt };
}

/** Limiter for login / password endpoints keyed by account identifier. */
export function authRateLimit(identifier: string, ip: string) {
  return rateLimit(`auth:${identifier}:${ip}`, { limit: 8, windowMs: 15 * 60 * 1000 });
}
