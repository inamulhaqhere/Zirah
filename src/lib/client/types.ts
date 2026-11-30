// Shared API types and client-safe route helpers.
// `homeFor` is duplicated from `@/lib/rbac/guard` because that module loads Prisma
// and cannot be imported in the browser.

export type RoleKey = "SUPER_ADMIN" | "ACADEMIC_MANAGER" | "MENTOR" | "STUDENT";
export type DivisionCode = "NATIONAL" | "INTERNATIONAL";
export type AccountStatus = "ACTIVE" | "INVITED" | "SUSPENDED" | "LOCKED" | "DEACTIVATED";

/** Public user shape (never includes password or session fields). */
export interface PublicUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  roleKey: string;
  status: AccountStatus;
  divisionId: string | null;
  divisionCode: DivisionCode | null;
  phone: string | null;
  timezone: string;
  bio: string | null;
  country: string | null;
  mustChangePassword: boolean;
  createdAt: string;
}

/** `GET /api/auth/me` */
export interface SessionResponse {
  user: PublicUser;
  permissions: string[];
  /** SUPER_ADMIN: an empty list means all divisions. */
  divisionIds: string[];
}

/** Landing page of each role. */
export function homeFor(role: string | null | undefined): string {
  return role === "STUDENT" ? "/portal/student" : role === "MENTOR" ? "/portal/mentor" : "/admin";
}

const AUTH_PATHS = new Set(["/login", "/register", "/forgot-password", "/reset-password", "/setup"]);

/**
 * Keeps only safe in-app paths for a post-login redirect: must start with a
 * single `/` and must not point back at an auth page.
 */
export function safeNextPath(value: string | string[] | null | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\") || /[\r\n]/.test(raw)) return null;
  try {
    const url = new URL(raw, "http://app.local");
    if (url.origin !== "http://app.local") return null;
    const path = url.pathname + url.search + url.hash;
    return AUTH_PATHS.has(url.pathname) ? null : path;
  } catch {
    return null;
  }
}

export function displayName(user: Pick<PublicUser, "firstName" | "lastName"> | null | undefined): string {
  return [user?.firstName, user?.lastName].filter((part) => typeof part === "string" && part.trim()).join(" ").trim() || "Unnamed";
}

export function divisionLabel(code: string | null | undefined): string | null {
  if (!code) return null;
  return code === "NATIONAL" ? "National" : code === "INTERNATIONAL" ? "International" : code;
}

export const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: "Super Administrator",
  ACADEMIC_MANAGER: "Academic Manager",
  MENTOR: "Mentor",
  STUDENT: "Student",
};

export const roleLabel = (role: string | null | undefined) => (role && ROLE_LABELS[role]) || role || "";
