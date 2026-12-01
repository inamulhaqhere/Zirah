import { describe, expect, it } from "vitest";
import { isLocalisedPath } from "@/components/i18n/locale-provider";

describe("isLocalisedPath", () => {
  it("translates the public website", () => {
    for (const path of ["/", "/courses", "/courses/ielts-foundation", "/divisions", "/about", "/contact"]) {
      expect(isLocalisedPath(path)).toBe(true);
    }
  });

  it("never mirrors the admin console or the portal, which are English tools", () => {
    for (const path of ["/admin", "/admin/divisions", "/portal", "/portal/student/courses", "/login", "/verify"]) {
      expect(isLocalisedPath(path)).toBe(false);
    }
  });

  it("does not mistake a public page for a guarded prefix", () => {
    expect(isLocalisedPath("/about-us")).toBe(true);
    expect(isLocalisedPath("/portalish")).toBe(true);
  });
});
