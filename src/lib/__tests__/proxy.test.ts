// The proxy is plain code: call it with a request and assert on the response it returns.
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { proxy } from "@/proxy";
import { dayKey } from "@/lib/client/format";

function request(path: string, init: { cookies?: Record<string, string>; headers?: Record<string, string> } = {}) {
  const req = new NextRequest(new URL(path, "https://zirahacademy.vercel.app"), { headers: init.headers });
  for (const [name, value] of Object.entries(init.cookies ?? {})) req.cookies.set(name, value);
  return req;
}

describe("proxy — guarded areas", () => {
  it("sends a signed-out visitor from the portal to the login page, remembering where they were going", () => {
    const res = proxy(request("/portal/student/courses?tab=active"));
    expect(res.status).toBe(307);
    const location = new URL(res.headers.get("location")!);
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("next")).toBe("/portal/student/courses?tab=active");
  });

  it("sends a signed-out visitor from the admin console to the login page", () => {
    const res = proxy(request("/admin/courses"));
    expect(res.status).toBe(307);
  });

  it("lets a request with a session cookie through — permissions are still checked server-side", () => {
    const res = proxy(request("/portal/student/courses", { cookies: { zirah_session: "opaque" } }));
    expect(res.headers.get("location")).toBeNull();
  });

  it("leaves the public site alone for signed-out visitors", () => {
    const res = proxy(request("/courses"));
    expect(res.headers.get("location")).toBeNull();
  });
});

// The attendance heatmap groups rows by `dayKey`; a month rendered as a name produced "2026-00-05"
// and every bucket missed, so the grid showed no classes at all.
describe("dayKey", () => {
  it("keys a day by its numeric month", () => {
    expect(dayKey("2026-03-05T12:00:00Z", "UTC")).toBe("2026-03-05");
    expect(dayKey("2026-11-05T12:00:00Z", "UTC")).toBe("2026-11-05");
    expect(dayKey("2026-12-31T23:30:00Z", "UTC")).toBe("2026-12-31");
  });

  it("shifts the day across the user's zone", () => {
    // 21:00 UTC on the 4th is the 5th in Karachi (+05:00).
    expect(dayKey("2026-03-04T21:00:00Z", "Asia/Karachi")).toBe("2026-03-05");
  });
});
