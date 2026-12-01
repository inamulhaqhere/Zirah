import { afterEach, describe, expect, it, vi } from "vitest";
import { logEvent, reportError } from "@/lib/observability/logger";

afterEach(() => vi.restoreAllMocks());

describe("logEvent", () => {
  it("writes one JSON line with the level, event and fields", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    logEvent("error", "api.unhandled", { path: "/api/x", status: 500 });
    expect(spy).toHaveBeenCalledTimes(1);
    const line = JSON.parse(String(spy.mock.calls[0][0]));
    expect(line.level).toBe("error");
    expect(line.event).toBe("api.unhandled");
    expect(line.path).toBe("/api/x");
    expect(typeof line.ts).toBe("string");
  });

  it("never writes a value under a secret-looking field name", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    logEvent("error", "auth.failed", { email: "a@b.c", password: "hunter2", authorization: "Bearer abc", apiKey: "k" });
    const raw = String(spy.mock.calls[0][0]);
    expect(raw).not.toContain("hunter2");
    expect(raw).not.toContain("Bearer abc");
    const line = JSON.parse(raw);
    expect(line.password).toBe("[redacted]");
    expect(line.authorization).toBe("[redacted]");
    expect(line.email).toBe("a@b.c");
  });

  it("records an error object with its message and stack", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const id = reportError("api.unhandled", new Error("boom"), { path: "/api/y" });
    const line = JSON.parse(String(spy.mock.calls[0][0]));
    expect(line.error.message).toBe("boom");
    expect(line.error.stack).toContain("boom");
    expect(line.requestId).toBe(id);
    expect(id).toHaveLength(8);
  });
});
