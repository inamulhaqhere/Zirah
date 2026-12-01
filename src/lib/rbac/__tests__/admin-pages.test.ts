// Page-level admin guards: every console page refuses to render without its permission,
// and the guard map stays in step with the sidebar that advertises those pages.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/lib/rbac/guard";
import { ADMIN_PAGE_GUARDS, requireAdminPage, type AdminPagePath } from "@/lib/rbac/admin-pages";
import { ALL_PERMISSION_KEYS } from "@/lib/rbac/permissions";
import { ADMIN_NAV } from "@/components/portal/portal-frame";

const redirectCalls: string[] = [];
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    redirectCalls.push(url);
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

const auth = vi.hoisted(() => ({ user: null as unknown as SessionUser }));
vi.mock("@/lib/auth/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth/session")>();
  return { ...actual, getCurrentSession: async () => (auth.user ? { token: "admin-page-guard-test", user: auth.user } : null) };
});

const user = (over: Partial<SessionUser>): SessionUser =>
  ({ id: "u1", roleKey: "ACADEMIC_MANAGER", rolePermissionKeys: [], extraPermissionKeys: [], divisionIds: [], ...over }) as SessionUser;

const CONSOLE_DIR = join(process.cwd(), "src/app/admin/(console)");

function pageFiles(dir: string = CONSOLE_DIR, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) pageFiles(full, out);
    else if (entry.name === "page.tsx") out.push(full);
  }
  return out;
}

/** "/admin/users" for .../users/page.tsx; a detail route guards with its parent list page. */
function guardPathOf(file: string): string {
  const segments = relative(CONSOLE_DIR, file).split("/").slice(0, -1);
  if (segments.length && segments[segments.length - 1].startsWith("[")) segments.pop();
  return segments.length ? `/admin/${segments.join("/")}` : "/admin";
}

const navKeys = (permission: string | string[] | undefined): string[] =>
  permission === undefined ? [] : Array.isArray(permission) ? permission : [permission];

describe("admin console page guards", () => {
  it("guards every page with the permission its sidebar entry declares", () => {
    const files = pageFiles();
    expect(files.length).toBeGreaterThanOrEqual(22);
    for (const file of files) {
      const path = guardPathOf(file);
      const source = readFileSync(file, "utf8");
      expect({ file: relative(process.cwd(), file), guarded: source.includes(`await requireAdminPage("${path}")`) }).toEqual({
        file: relative(process.cwd(), file),
        guarded: true,
      });
    }
  });

  it("keeps the guard map in step with the sidebar", () => {
    const nav = new Map(ADMIN_NAV.map((item) => [item.href, navKeys(item.permission).sort()]));
    for (const [href, permissions] of nav) {
      expect({ href, guard: [...(ADMIN_PAGE_GUARDS[href as AdminPagePath] ?? [])].sort() }).toEqual({ href, guard: permissions });
    }
    const pagePaths = new Set(pageFiles().map(guardPathOf));
    for (const path of Object.keys(ADMIN_PAGE_GUARDS)) expect({ path, page: pagePaths.has(path) }).toEqual({ path, page: true });
    for (const [path, permissions] of Object.entries(ADMIN_PAGE_GUARDS)) {
      expect({ path, known: permissions.every((key) => ALL_PERMISSION_KEYS.includes(key)) }).toEqual({ path, known: true });
    }
  });
});

describe("requireAdminPage", () => {
  it("sends an anonymous visitor to the admin sign-in", async () => {
    auth.user = null as unknown as SessionUser;
    redirectCalls.length = 0;
    await expect(requireAdminPage("/admin/users")).rejects.toThrow("NEXT_REDIRECT:/admin/login");
  });

  it("refuses a signed-in user without the permission", async () => {
    auth.user = user({ rolePermissionKeys: ["courses.view"] });
    redirectCalls.length = 0;
    await expect(requireAdminPage("/admin/users")).rejects.toThrow("NEXT_REDIRECT:/forbidden");
    expect(redirectCalls).toEqual(["/forbidden"]);
  });

  it("admits the user when any one of the listed permissions is held", async () => {
    auth.user = user({ rolePermissionKeys: ["crossdivision.approve"] });
    redirectCalls.length = 0;
    await expect(requireAdminPage("/admin/admissions")).resolves.toMatchObject({ token: "admin-page-guard-test" });
    expect(redirectCalls).toEqual([]);
  });

  it("admits a super admin everywhere", async () => {
    auth.user = user({ roleKey: "SUPER_ADMIN" });
    redirectCalls.length = 0;
    for (const path of Object.keys(ADMIN_PAGE_GUARDS) as AdminPagePath[]) {
      await expect(requireAdminPage(path)).resolves.toBeTruthy();
    }
    expect(redirectCalls).toEqual([]);
  });
});
