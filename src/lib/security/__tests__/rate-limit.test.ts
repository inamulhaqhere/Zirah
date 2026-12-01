import { describe, expect, it } from "vitest";
import { authRateLimit, rateLimit } from "@/lib/security/rate-limit";
import { prisma } from "@/lib/db/client";

const policy = { limit: 3, windowMs: 60_000 };
// Fresh keys per case: the limiter keeps its counters in the shared table.
const key = (name: string) => `${name}:${Date.now()}:${Math.random()}`;

describe("rateLimit", () => {
  it("allows requests up to the limit and refuses the next one", async () => {
    const k = key("limit");
    for (let i = 0; i < 3; i++) {
      const r = await rateLimit(k, policy);
      expect(r.allowed).toBe(true);
      expect(r.remaining).toBe(2 - i);
    }
    const blocked = await rateLimit(k, policy);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.resetAt).toBeGreaterThan(Date.now());
    expect(blocked.resetAt).toBeLessThanOrEqual(Date.now() + policy.windowMs);
  });

  it("counts per key, so one caller never blocks another", async () => {
    const a = key("caller-a");
    const b = key("caller-b");
    for (let i = 0; i < 5; i++) expect((await rateLimit(a, policy)).allowed).toBe(i < 3);
    expect((await rateLimit(b, policy)).allowed).toBe(true);
  });

  it("keeps exhausting the bucket refused for the whole window", async () => {
    const k = key("exhausted");
    while ((await rateLimit(k, policy)).allowed) {
      // exhaust
    }
    const first = await rateLimit(k, policy);
    const again = await rateLimit(k, policy);
    expect(again.allowed).toBe(false);
    expect(again.resetAt).toBe(first.resetAt);
  });

  it("keeps the counter in the shared table, so every instance sees the same window", async () => {
    const k = key("shared-store");
    await rateLimit(k, policy);
    await rateLimit(k, policy);
    const row = await prisma.rateLimitBucket.findUnique({ where: { key: k } });
    expect(row?.count).toBe(2);
    expect(row?.resetAt.getTime()).toBeGreaterThan(Date.now());
  });

  it("starts a fresh window once the previous one has expired", async () => {
    const k = key("expired");
    await prisma.rateLimitBucket.create({ data: { key: k, count: 99, resetAt: new Date(Date.now() - 1_000) } });
    const r = await rateLimit(k, policy);
    expect(r.allowed).toBe(true);
    expect(r.remaining).toBe(2);
  });
});

describe("authRateLimit", () => {
  it("locks a bucket after eight attempts", async () => {
    const k = key("account");
    for (let i = 0; i < 8; i++) expect((await authRateLimit(k, "203.0.113.9")).allowed).toBe(true);
    expect((await authRateLimit(k, "203.0.113.9")).allowed).toBe(false);
  });

  it("separates buckets by account and by IP", async () => {
    const account = key("shared-account");
    while ((await authRateLimit(account, "203.0.113.9")).allowed) {
      // exhaust for one IP
    }
    // The same account from another IP, and another account from the exhausted IP, are unaffected.
    expect((await authRateLimit(account, "203.0.113.10")).allowed).toBe(true);
    expect((await authRateLimit(key("other-account"), "203.0.113.9")).allowed).toBe(true);
  });
});
