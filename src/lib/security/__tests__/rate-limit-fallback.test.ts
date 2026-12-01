// When the shared store is unreachable the limiter must still throttle instead of failing open.
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/client", () => ({
  prisma: {
    $queryRaw: async () => {
      throw new Error("shared store unreachable");
    },
  },
}));

import { rateLimit } from "@/lib/security/rate-limit";

describe("rateLimit without a reachable shared store", () => {
  it("falls back to in-process counters and still refuses over the limit", async () => {
    const policy = { limit: 2, windowMs: 60_000 };
    const k = `fallback:${Date.now()}:${Math.random()}`;
    expect((await rateLimit(k, policy)).allowed).toBe(true);
    expect((await rateLimit(k, policy)).allowed).toBe(true);
    expect((await rateLimit(k, policy)).allowed).toBe(false);
  });
});
