// Opaque DB-backed sessions. Cookie holds a random token; DB stores only its SHA-256 hash.
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import type { User, Division, RoleKey } from "@prisma/client";
import { prisma } from "@/lib/db/client";

export const SESSION_COOKIE = "zirah_session";
export const SESSION_DAYS = 7;
const SLIDE_MS = 24 * 60 * 60 * 1000;

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export type SessionUser = Omit<User, "passwordHash"> & {
  roleKey: RoleKey;
  extraPermissionKeys: string[];
  rolePermissionKeys: string[];
  divisionCode: Division["code"] | null;
  divisionIds: string[]; // home + authorised divisions (empty for SUPER_ADMIN = all)
};

export type AuthSession = { token: string; user: SessionUser };

export async function createSession(params: {
  userId: string;
  ip?: string | null;
  userAgent?: string | null;
}): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await prisma.session.create({
    data: { userId: params.userId, tokenHash: hashToken(token), csrfSecret: randomBytes(16).toString("base64url"), expiresAt, ipAddress: params.ip ?? null, userAgent: params.userAgent ?? null },
  });
  await prisma.session.deleteMany({ where: { userId: params.userId, OR: [{ expiresAt: { lt: new Date() } }, { revokedAt: { not: null } }] } });
  return { token, expiresAt };
}

export async function revokeSession(token: string): Promise<void> {
  await prisma.session.updateMany({ where: { tokenHash: hashToken(token), revokedAt: null }, data: { revokedAt: new Date() } });
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  await prisma.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
}

export async function getSessionFromToken(token: string | undefined | null): Promise<AuthSession | null> {
  if (!token || token.length < 20) return null;
  const tokenHash = hashToken(token);
  const row = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          role: { include: { permissions: { include: { permission: true } } } },
          division: true,
          extraPermissions: { where: { OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }, include: { permission: true } },
          divisionAccess: { include: { division: true } },
        },
      },
    },
  });
  if (!row || row.revokedAt || row.expiresAt < new Date()) {
    if (row?.id) await prisma.session.deleteMany({ where: { id: row.id } });
    return null;
  }
  const u = row.user;
  if (u.status !== "ACTIVE") return null;

  const rolePermissionKeys = u.role.permissions.map((rp) => rp.permission.key);
  const extraPermissionKeys = u.extraPermissions.map((up) => up.permission.key);
  const divisionIds = u.divisionId
    ? [u.divisionId, ...u.divisionAccess.map((d) => d.divisionId).filter((id) => id !== u.divisionId)]
    : u.divisionAccess.map((d) => d.divisionId);

  // Sliding expiry: refresh once per day.
  if (row.expiresAt.getTime() - Date.now() < (SESSION_DAYS - 1) * 24 * 60 * 60 * 1000) {
    await prisma.session.update({ where: { id: row.id }, data: { expiresAt: new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000), lastSeenAt: new Date() } });
  } else if (Date.now() - row.lastSeenAt.getTime() > 5 * 60 * 1000) {
    await prisma.session.update({ where: { id: row.id }, data: { lastSeenAt: new Date() } });
  }

  const { passwordHash: _ph, ...safeUser } = u;
  return {
    token,
    user: {
      ...safeUser,
      roleKey: u.role.key as RoleKey,
      rolePermissionKeys,
      extraPermissionKeys,
      divisionCode: u.division?.code ?? null,
      divisionIds: u.role.key === "SUPER_ADMIN" ? [] : divisionIds,
    },
  };
}

export async function getCurrentSession(): Promise<AuthSession | null> {
  const store = await cookies();
  return getSessionFromToken(store.get(SESSION_COOKIE)?.value);
}

export const sessionCookieOptions = (expiresAt: Date) => ({
  name: SESSION_COOKIE,
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  expires: expiresAt,
});
