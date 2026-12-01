// The security headers in next.config.ts are the only place these are set; assert the
// shape Next will emit so a typo cannot silently drop clickjacking/MIME protection.
import { describe, expect, it } from "vitest";
import nextConfig, { securityHeaders } from "../../../../next.config";

const headerMap = () => new Map(securityHeaders.map((h) => [h.key.toLowerCase(), h.value]));

describe("security headers", () => {
  it("applies to every path", async () => {
    const rules = await nextConfig.headers?.();
    expect(rules).toHaveLength(1);
    expect(rules?.[0].source).toBe("/(.*)");
    expect(rules?.[0].headers).toEqual(securityHeaders);
  });

  it("sets the baseline protections", () => {
    const headers = headerMap();
    expect(headers.get("x-content-type-options")).toBe("nosniff");
    expect(headers.get("x-frame-options")).toBe("DENY");
    expect(headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(headers.get("permissions-policy")).toContain("camera=()");
    expect(headers.get("permissions-policy")).toContain("geolocation=()");
  });

  it("blocks framing in the CSP without a script-src that would break Next's inline bootstrap", () => {
    const csp = headerMap().get("content-security-policy") ?? "";
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toContain("script-src");
    expect(csp).not.toContain("default-src");
  });

  it("leaves HSTS to the host so the header is not sent twice", () => {
    expect(headerMap().has("strict-transport-security")).toBe(false);
  });
});
