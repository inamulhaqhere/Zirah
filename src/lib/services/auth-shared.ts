// Shared helpers for the authentication services.
import type { DivisionCode, Prisma, User } from "@prisma/client";
import { ApiError } from "@/lib/api/handler";
import { assessPasswordStrength } from "@/lib/auth/password";
import type { SessionUser } from "@/lib/auth/session";

export const MAX_FAILED_LOGINS = 5;
export const LOCKOUT_MINUTES = 15;
export const INVITATION_TTL_DAYS = 7;
export const RESET_TOKEN_TTL_MINUTES = 30;

/** Account lockout after `MAX_FAILED_LOGINS` consecutive failures, reset on success or by an administrator. */
export const lockoutMessage = () => `Too many failed sign-in attempts. This account is locked for ${LOCKOUT_MINUTES} minutes.`;

export const USER_INCLUDE = { role: { select: { key: true } }, division: { select: { code: true } } } as const satisfies Prisma.UserInclude;
export type AuthUserRow = Prisma.UserGetPayload<{ include: typeof USER_INCLUDE }>;

/** Shape exposed to clients; never includes passwordHash, lockout counters or session fields. */
export type PublicUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  roleKey: string;
  status: User["status"];
  divisionId: string | null;
  divisionCode: DivisionCode | null;
  phone: string | null;
  timezone: string;
  bio: string | null;
  country: string | null;
  mustChangePassword: boolean;
  createdAt: Date;
};

export function toPublicUser(u: AuthUserRow): PublicUser {
  return publicUserFields(u.id, u, u.role.key, u.division?.code ?? null);
}

export function sessionPublicUser(u: SessionUser): PublicUser {
  return publicUserFields(u.id, u, u.roleKey, u.divisionCode);
}

function publicUserFields(
  id: string,
  u: Pick<User, "email" | "firstName" | "lastName" | "status" | "divisionId" | "phone" | "timezone" | "bio" | "country" | "mustChangePassword" | "createdAt">,
  roleKey: string,
  divisionCode: DivisionCode | null,
): PublicUser {
  return {
    id,
    email: u.email,
    firstName: u.firstName,
    lastName: u.lastName,
    roleKey,
    status: u.status,
    divisionId: u.divisionId,
    divisionCode,
    phone: u.phone,
    timezone: u.timezone,
    bio: u.bio,
    country: u.country,
    mustChangePassword: u.mustChangePassword,
    createdAt: u.createdAt,
  };
}

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** Enforces the password policy at every place a password is set. */
export function assertPasswordStrength(password: string, email?: string): void {
  const { ok, issues } = assessPasswordStrength(password);
  const extra = [...issues];
  const local = email?.split("@")[0] ?? "";
  if (local.length >= 4 && password.toLowerCase().includes(local.toLowerCase())) extra.push("Do not use your email address in your password.");
  if (!ok || extra.length) throw new ApiError(422, "weak_password", "Choose a stronger password.", extra.map((message) => ({ path: "password", message })));
}

export function appUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}
