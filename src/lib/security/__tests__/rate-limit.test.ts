import { describe, expect, it } from "vitest";
import { authRateLimit, rateLimit } from "@/lib/security/rate-limit";

const policy = { limit: 3, windowMs: 60_000 };
// Fresh keys per case: the limiter keeps its buckets in a module-level store shared by the whole test run.
const key = (name: string) => `${name}:${Date.now()}:${Math.random()}`;

describe("rateLimit", () => {
  it("allows requests up to the limit and refuses the next one", () => {
    const k = key("limit");
    for (let i = 0; i < 3; i++) {
      const r = rateLimit(k, policy);
      expect(r.allowed).toBe(true);
      expect(r.remaining).toBe(2 - i);
    }
    const blocked = rateLimit(k, policy);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.resetAt).toBeGreaterThan(Date.now());
    expect(blocked.resetAt).toBeLessThanOrEqual(Date.now() + policy.windowMs);
  });

  it("counts per key, so one caller never blocks another", () => {
    const a = key("caller-a");
    const b = key("caller-b");
    for (let i = 0; i < 5; i++) expect(rateLimit(a, policy).allowed).toBe(i < 3);
    expect(rateLimit(b, policy).allowed).toBe(true);
  });

  it("keeps exhausting the bucket refused for the whole window", () => {
    const k = key("exhausted");
    while (rateLimit(k, policy).allowed) {
      // exhaust
    }
    const first = rateLimit(k, policy);
    const again = rateLimit(k, policy);
    expect(again.allowed).toBe(false);
    expect(again.resetAt).toBe(first.resetAt);
  });
});

describe("authRateLimit", () => {
  it("locks a bucket after eight attempts", () => {
    const k = key("account");
    for (let i = 0; i < 8; i++) expect(authRateLimit(k, "203.0.113.9").allowed).toBe(true);
    expect(authRateLimit(k, "203.0.113.9").allowed).toBe(false);
  });

  it("separates buckets by account and by IP", () => {
    const account = key("shared-account");
    while (authRateLimit(account, "203.0.113.9").allowed) {
      // exhaust for one IP
    }
    // The same account from another IP, and another account from the exhausted IP, are unaffected.
    expect(authRateLimit(account, "203.0.113.10").allowed).toBe(true);
    expect(authRateLimit(key("other-account"), "203.0.113.9").allowed).toBe(true);
  });
});
