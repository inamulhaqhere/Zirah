// Who may sign in at /admin/login. Client-safe (no Prisma), shared by the page and the form.
import type { RoleKey } from "@/lib/client/types";

/** Roles that own the admin console. Students and mentors use their own portals. */
export const ADMIN_CONSOLE_ROLES: readonly RoleKey[] = ["SUPER_ADMIN", "ACADEMIC_MANAGER"];

export function canOpenAdminConsole(role: string | null | undefined): boolean {
  return !!role && (ADMIN_CONSOLE_ROLES as readonly string[]).includes(role);
}

/** Label used in copy, e.g. "This is the staff sign-in". */
export function roleLabel(role: string | null | undefined): string {
  switch (role) {
    case "STUDENT":
      return "student";
    case "MENTOR":
      return "mentor";
    case "ACADEMIC_MANAGER":
      return "academic manager";
    case "SUPER_ADMIN":
      return "super administrator";
    default:
      return "staff";
  }
}
