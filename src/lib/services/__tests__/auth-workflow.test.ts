// Integration tests for the authentication and staff-onboarding workflows, against the real local database.
// Covers: open registration, login, lockout, rate limiting, sessions, password change/reset, invitations and admin guards.
import { PrismaClient, type DivisionCode } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getSessionFromToken } from "@/lib/auth/session";
import { ensureBaseData } from "@/lib/db/seed-base";
import { changePassword, requestPasswordReset, resetPassword } from "@/lib/services/auth-password";
import { updateProfile } from "@/lib/services/auth-profile";
import { register } from "@/lib/services/auth-register";
import { getSetupStatus, setupSuperAdmin } from "@/lib/services/auth-setup";
import { login, logout } from "@/lib/services/auth-login";
import { createInvitation } from "@/lib/services/admin-invitations";
import { createUser, resetUserPassword, setUserStatus } from "@/lib/services/admin-users";
import { createFixtureUser, errorOf, removeFixtureUsers, statusOf, testInfo, type FixtureUser } from "@/test/fixtures";

const prisma = new PrismaClient();
const stamp = Date.now().toString(36);
const email = (name: string) => `auth-test-${stamp}-${name}@example.test`;
const STUDENT_PASSWORD = "Student!Pass2026a";
const STUDENT_NEW_PASSWORD = "Student!Pass2026b";

let superAdmin: FixtureUser;
let nationalManager: FixtureUser;
let national: { id: string; code: DivisionCode };
let international: { id: string; code: DivisionCode };
let bootstrappedId: string | null = null;
const fixtureIds: string[] = [];

beforeAll(async () => {
  await ensureBaseData();
  national = await prisma.division.findFirstOrThrow({ where: { code: "NATIONAL" }, select: { id: true, code: true } });
  international = await prisma.division.findFirstOrThrow({ where: { code: "INTERNATIONAL" }, select: { id: true, code: true } });
  superAdmin = await createFixtureUser(prisma, { email: email("superadmin"), role: "SUPER_ADMIN", division: null });
  nationalManager = await createFixtureUser(prisma, { email: email("manager"), role: "ACADEMIC_MANAGER", division: national, sessionDivisionIds: [national.id] });
  fixtureIds.push(superAdmin.user.id, nationalManager.user.id);
});

afterAll(async () => {
  const ids = [...fixtureIds, bootstrappedId, ...(await prisma.user.findMany({ where: { email: { startsWith: `auth-test-${stamp}-` } }, select: { id: true } })).map((u) => u.id)].filter((id): id is string => !!id);
  await removeFixtureUsers(prisma, ids);
  await prisma.$disconnect();
});

describe("bootstrap safety", () => {
  it("refuses to create a second SUPER_ADMIN (409)", async () => {
    // A shared database is normally bootstrapped already; on an empty one this performs the real first-time setup.
    if ((await getSetupStatus()).needed) {
      const first = await setupSuperAdmin({ email: email("bootstrap"), password: "Bootstrap!Pass2026", firstName: "Boot", lastName: "Strap" }, testInfo());
      bootstrappedId = first.user.id;
      expect(first.user.roleKey).toBe("SUPER_ADMIN");
    }
    const err = await errorOf(() => setupSuperAdmin({ email: email("second-admin"), password: "Bootstrap!Pass2026", firstName: "Second", lastName: "Admin" }, testInfo()));
    expect(err).toMatchObject({ status: 409, code: "setup_complete" });
    expect((await getSetupStatus()).needed).toBe(false);
    expect(await prisma.user.count({ where: { email: email("second-admin") } })).toBe(0);
  });
});

describe("open registration and login", () => {
  it("registers a student in the chosen division without exposing the password", async () => {
    const result = await register({ email: email("student"), password: STUDENT_PASSWORD, firstName: "Auth", lastName: "Student", divisionCode: "NATIONAL" }, testInfo());
    fixtureIds.push(result.user.id);
    expect(result.invited).toBe(false);
    expect(result.user).toMatchObject({ roleKey: "STUDENT", status: "ACTIVE", divisionCode: "NATIONAL" });
    const row = await prisma.user.findUniqueOrThrow({ where: { id: result.user.id } });
    expect(row.passwordHash.startsWith("scrypt$")).toBe(true);
    expect(row.passwordHash).not.toContain(STUDENT_PASSWORD);
    expect(JSON.stringify(result)).not.toContain("passwordHash");
  });

  it("rejects a duplicate e-mail and a weak password", async () => {
    const base = { email: email("student"), firstName: "Auth", lastName: "Student" };
    expect(await statusOf(() => register({ ...base, password: STUDENT_PASSWORD }, testInfo()))).toBe(409);
    const weak = await errorOf(() => register({ ...base, email: email("weak"), password: "weakpass", firstName: "Weak", lastName: "Pass" }, testInfo()));
    expect(weak).toMatchObject({ status: 422, code: "weak_password" });
    expect(await prisma.user.count({ where: { email: email("weak") } })).toBe(0);
  });

  it("gives the same error for an unknown e-mail and a wrong password", async () => {
    const unknown = await errorOf(() => login({ email: email("nobody"), password: "Wrong!Pass2026" }, testInfo("127.0.1.1")));
    const wrong = await errorOf(() => login({ email: email("student"), password: "Wrong!Pass2026" }, testInfo("127.0.1.2")));
    expect(unknown).toMatchObject({ status: 401, code: "invalid_credentials" });
    expect(wrong?.status).toBe(unknown?.status);
    expect(wrong?.code).toBe(unknown?.code);
    expect(wrong?.message).toBe(unknown?.message);
  });

  it("locks the account after five failed attempts without revealing that it exists", async () => {
    const ip = "127.0.2.1";
    const student = await prisma.user.findUniqueOrThrow({ where: { email: email("student") } });
    // Every wrong password answers 401 — including the attempt that triggers the lock.
    for (let i = 0; i < 5; i++) expect(await statusOf(() => login({ email: email("student"), password: "Wrong!Pass2026" }, testInfo(ip)))).toBe(401);
    const locked = await prisma.user.findUniqueOrThrow({ where: { id: student.id } });
    expect(locked.lockedUntil).not.toBeNull();
    expect(Math.abs(locked.lockedUntil!.getTime() - Date.now() - 15 * 60_000)).toBeLessThan(5_000);

    // A wrong password on the locked account is indistinguishable from an unknown e-mail …
    const whileLocked = await errorOf(() => login({ email: email("student"), password: "Wrong!Pass2026" }, testInfo("127.0.2.2")));
    const unknown = await errorOf(() => login({ email: email("nobody"), password: "Wrong!Pass2026" }, testInfo("127.0.2.3")));
    expect(whileLocked).toMatchObject({ status: 401, code: "invalid_credentials" });
    expect(whileLocked?.message).toBe(unknown?.message);
    // … and further wrong guesses do not extend the lock.
    expect((await prisma.user.findUniqueOrThrow({ where: { id: student.id } })).lockedUntil?.getTime()).toBe(locked.lockedUntil!.getTime());

    // Only the correct password reveals the lock — to someone who already holds it.
    const correct = await errorOf(() => login({ email: email("student"), password: STUDENT_PASSWORD }, testInfo("127.0.2.4")));
    expect(correct).toMatchObject({ status: 423, code: "account_locked" });
    expect(await prisma.session.count({ where: { userId: student.id } })).toBe(0);
  });

  it("rate limits repeated attempts per account and IP", async () => {
    const ip = "127.0.3.1";
    const attempts = [];
    for (let i = 0; i < 9; i++) attempts.push(await statusOf(() => login({ email: email("ratelimit"), password: "Wrong!Pass2026" }, testInfo(ip))));
    expect(attempts.slice(0, 8).every((s) => s === 401)).toBe(true);
    expect(attempts[8]).toBe(429);
    // A different IP is a different bucket.
    expect(await statusOf(() => login({ email: email("ratelimit"), password: "Wrong!Pass2026" }, testInfo("127.0.3.2")))).toBe(401);
  });

  it("signs in after an unlock, issues a usable session and resets the failure counter", async () => {
    const student = await prisma.user.findUniqueOrThrow({ where: { email: email("student") } });
    await prisma.user.update({ where: { id: student.id }, data: { lockedUntil: null, failedLoginCount: 0 } });
    const session = await login({ email: email("student"), password: STUDENT_PASSWORD }, testInfo("127.0.4.1"));
    expect(session.token.length).toBeGreaterThanOrEqual(40);
    const fresh = await prisma.user.findUniqueOrThrow({ where: { id: student.id } });
    expect(fresh.failedLoginCount).toBe(0);
    expect(fresh.lockedUntil).toBeNull();

    const resolved = await getSessionFromToken(session.token);
    expect(resolved?.user.id).toBe(student.id);
    expect(resolved?.user).not.toHaveProperty("passwordHash");
    expect(await getSessionFromToken(`${session.token}x`)).toBeNull();
    expect(await getSessionFromToken(undefined)).toBeNull();
    // Only the hash of the session token is stored.
    expect(await prisma.session.count({ where: { tokenHash: session.token } })).toBe(0);
  });

  it("does not sign in a suspended account, and revokes its sessions", async () => {
    const target = await register({ email: email("suspended"), password: STUDENT_PASSWORD, firstName: "Soon", lastName: "Suspended" }, testInfo());
    fixtureIds.push(target.user.id);
    const session = await login({ email: email("suspended"), password: STUDENT_PASSWORD }, testInfo("127.0.5.1"));
    await setUserStatus(superAdmin.user, target.user.id, "SUSPENDED", "integration test", testInfo());
    expect(await statusOf(() => login({ email: email("suspended"), password: STUDENT_PASSWORD }, testInfo("127.0.5.2")))).toBe(403);
    expect(await getSessionFromToken(session.token)).toBeNull();
  });
});

describe("own-account changes", () => {
  it("updates the profile", async () => {
    const student = await prisma.user.findUniqueOrThrow({ where: { email: email("student") } });
    const updated = await updateProfile(student.id, { firstName: "Auth", lastName: "Student", phone: "+923001234567", bio: "integration test" }, testInfo());
    expect(updated.phone).toBe("+923001234567");
    expect(updated.bio).toBe("integration test");
  });

  it("changes the password: new session, old sessions revoked, rules enforced", async () => {
    const ip = "127.0.6.1";
    const old = await login({ email: email("student"), password: STUDENT_PASSWORD }, testInfo(ip));
    const sessionUser = (await getSessionFromToken(old.token))!.user;

    expect((await errorOf(() => changePassword(sessionUser, { currentPassword: "Wrong!Pass2026", newPassword: STUDENT_NEW_PASSWORD }, testInfo())))?.code).toBe("invalid_current_password");
    expect((await errorOf(() => changePassword(sessionUser, { currentPassword: STUDENT_PASSWORD, newPassword: STUDENT_PASSWORD }, testInfo())))?.code).toBe("password_unchanged");
    expect((await errorOf(() => changePassword(sessionUser, { currentPassword: STUDENT_PASSWORD, newPassword: "weakpass1!" }, testInfo())))?.code).toBe("weak_password");
    expect(await statusOf(() => login({ email: email("student"), password: STUDENT_PASSWORD }, testInfo("127.0.6.2")))).toBe(200);

    const changed = await changePassword(sessionUser, { currentPassword: STUDENT_PASSWORD, newPassword: STUDENT_NEW_PASSWORD }, testInfo(ip));
    expect(changed.token.length).toBeGreaterThanOrEqual(40);
    expect(changed.token).not.toBe(old.token);
    expect(await getSessionFromToken(old.token)).toBeNull();
    expect((await getSessionFromToken(changed.token))?.user.id).toBe(sessionUser.id);
    expect(await statusOf(() => login({ email: email("student"), password: STUDENT_PASSWORD }, testInfo("127.0.6.3")))).toBe(401);
    expect((await login({ email: email("student"), password: STUDENT_NEW_PASSWORD }, testInfo("127.0.6.4"))).user.id).toBe(sessionUser.id);
  });

  it("logs out by revoking the session server-side", async () => {
    const session = await login({ email: email("student"), password: STUDENT_NEW_PASSWORD }, testInfo("127.0.7.1"));
    const user = (await getSessionFromToken(session.token))!.user;
    await logout(session.token, user, testInfo("127.0.7.1"));
    expect(await getSessionFromToken(session.token)).toBeNull();
  });
});

describe("forgot / reset password", () => {
  const originalProvider = process.env.EMAIL_PROVIDER;
  const originalInfo = console.info;
  let mailed = "";

  beforeAll(() => {
    process.env.EMAIL_PROVIDER = "console";
    console.info = (...args: unknown[]) => {
      mailed += args.map(String).join(" ");
    };
  });
  afterAll(() => {
    if (originalProvider === undefined) delete process.env.EMAIL_PROVIDER;
    else process.env.EMAIL_PROVIDER = originalProvider;
    console.info = originalInfo;
  });

  it("e-mails a single-use token that is stored only as a hash", async () => {
    await requestPasswordReset(email("student"), testInfo());
    const token = mailed.match(/token=([A-Za-z0-9_-]{20,})/)?.[1] ?? "";
    expect(token.length).toBeGreaterThanOrEqual(40);
    expect(await prisma.passwordResetToken.findFirst({ where: { tokenHash: { contains: token } } })).toBeNull();
    expect(await prisma.passwordResetToken.count({ where: { user: { email: email("student") }, usedAt: null } })).toBeGreaterThan(0);

    // Unknown addresses are accepted silently and send nothing.
    const before = mailed.length;
    await requestPasswordReset(email("nobody"), testInfo());
    expect(mailed.length).toBe(before);

    expect((await errorOf(() => resetPassword("not-a-real-token-aaaaaaaaaaaaaaaa", "Reset!Pass2026x", testInfo())))?.status).toBe(400);
    expect((await errorOf(() => resetPassword(token, "weakpass1!", testInfo())))?.code).toBe("weak_password");
  });

  it("resets the password once, revokes sessions and works for the next login", async () => {
    const token = mailed.match(/token=([A-Za-z0-9_-]{20,})/)?.[1] ?? "";
    const live = await login({ email: email("student"), password: STUDENT_NEW_PASSWORD }, testInfo("127.0.8.1"));
    await resetPassword(token, "Reset!Pass2026x", testInfo());
    expect(await getSessionFromToken(live.token)).toBeNull();
    expect((await errorOf(() => resetPassword(token, "Reset!Pass2026y", testInfo())))?.status).toBe(400);
    expect(await statusOf(() => login({ email: email("student"), password: STUDENT_NEW_PASSWORD }, testInfo("127.0.8.2")))).toBe(401);
    expect((await login({ email: email("student"), password: "Reset!Pass2026x" }, testInfo("127.0.8.3"))).user.email).toBe(email("student"));
  });
});

describe("staff onboarding", () => {
  it("creates an invitation whose token is returned once and stored only as a hash", async () => {
    const invitation = await createInvitation(superAdmin.user, { email: email("mentor"), firstName: "Invited", lastName: "Mentor", roleKey: "MENTOR", divisionId: national.id }, testInfo());
    const token = new URL(invitation.inviteUrl).searchParams.get("invite") ?? "";
    expect(new URL(invitation.inviteUrl).pathname).toBe("/register");
    expect(token.length).toBeGreaterThanOrEqual(40);
    expect(await prisma.invitation.count({ where: { email: email("mentor"), tokenHash: { contains: token } } })).toBe(0);

    const other = await errorOf(() => register({ email: email("someone-else"), password: "Mentor!Pass2026m", firstName: "Other", lastName: "Person", inviteToken: token }, testInfo()));
    expect(other).toMatchObject({ status: 403, code: "invite_mismatch" });
    expect(await prisma.user.count({ where: { email: email("someone-else") } })).toBe(0);
  });

  it("activates the invited account with the invited role and division, exactly once", async () => {
    const invitation = await createInvitation(superAdmin.user, { email: email("mentor"), firstName: "Invited", lastName: "Mentor", roleKey: "MENTOR", divisionId: national.id }, testInfo());
    const token = new URL(invitation.inviteUrl).searchParams.get("invite") ?? "";
    const registered = await register({ email: email("mentor"), password: "Mentor!Pass2026m", firstName: "Invited", lastName: "Mentor", inviteToken: token }, testInfo());
    fixtureIds.push(registered.user.id);
    expect(registered.invited).toBe(true);
    expect(registered.user).toMatchObject({ roleKey: "MENTOR", status: "ACTIVE", divisionCode: "NATIONAL" });
    expect((await prisma.invitation.findUniqueOrThrow({ where: { id: invitation.id } })).acceptedAt).not.toBeNull();

    expect(await statusOf(() => register({ email: email("mentor"), password: "Mentor!Pass2026m", firstName: "Invited", lastName: "Mentor", inviteToken: token }, testInfo()))).toBeGreaterThanOrEqual(400);
    expect(await prisma.user.count({ where: { email: email("mentor") } })).toBe(1);
  });

  it("invalidates earlier links when the same e-mail is invited again", async () => {
    const first = await createInvitation(superAdmin.user, { email: email("twice"), firstName: "Invited", lastName: "Twice", roleKey: "MENTOR", divisionId: national.id }, testInfo());
    const second = await createInvitation(superAdmin.user, { email: email("twice"), firstName: "Invited", lastName: "Twice", roleKey: "MENTOR", divisionId: national.id }, testInfo());
    expect(await prisma.invitation.count({ where: { id: first.id } })).toBe(0);
    const registered = await register({ email: email("twice"), password: "Mentor!Pass2026t", firstName: "Invited", lastName: "Twice", inviteToken: new URL(second.inviteUrl).searchParams.get("invite") ?? "" }, testInfo());
    fixtureIds.push(registered.user.id);
    expect(registered.user.roleKey).toBe("MENTOR");
  });

  it("issues a temporary password once and forces a change at next login", async () => {
    const created = await createUser(superAdmin.user, { email: email("staff"), firstName: "Staff", lastName: "Member", roleKey: "MENTOR", divisionId: international.id, reason: "integration test" }, testInfo());
    fixtureIds.push(created.user.id);
    expect(created.temporaryPassword.length).toBeGreaterThanOrEqual(12);
    expect(created.user.mustChangePassword).toBe(true);
    expect(JSON.stringify(created.user)).not.toContain(created.temporaryPassword);

    const reset = await resetUserPassword(superAdmin.user, created.user.id, undefined, testInfo());
    expect(reset.temporaryPassword).not.toBe(created.temporaryPassword);
    expect(reset.user.mustChangePassword).toBe(true);
    const row = await prisma.user.findUniqueOrThrow({ where: { id: created.user.id } });
    expect(row.passwordHash).not.toContain(reset.temporaryPassword);
    // The temporary password really signs in.
    expect((await login({ email: email("staff"), password: reset.temporaryPassword }, testInfo("127.0.9.1"))).user.id).toBe(created.user.id);
  });

  it("keeps a division manager inside their own division and below their own role", async () => {
    const manager = nationalManager.user;
    const otherDivision = await errorOf(() => createUser(manager, { email: email("intl-staff"), firstName: "Intl", lastName: "Staff", roleKey: "MENTOR", divisionId: international.id }, testInfo()));
    expect(otherDivision?.status).toBe(403);
    const aboveRole = await errorOf(() => createUser(manager, { email: email("another-manager"), firstName: "Another", lastName: "Manager", roleKey: "ACADEMIC_MANAGER", divisionId: national.id }, testInfo()));
    expect(aboveRole?.status).toBe(403);
    const superAdminTarget = await errorOf(() => resetUserPassword(manager, superAdmin.user.id, undefined, testInfo()));
    expect(superAdminTarget?.status).toBe(403);
    expect(await prisma.user.count({ where: { email: { in: [email("intl-staff"), email("another-manager")] } } })).toBe(0);

    const allowed = await createUser(manager, { email: email("nat-mentor"), firstName: "Nat", lastName: "Mentor", roleKey: "MENTOR", divisionId: national.id }, testInfo());
    fixtureIds.push(allowed.user.id);
    expect(allowed.user.divisionCode).toBe("NATIONAL");
  });

  it("records every sensitive action in the audit trail", async () => {
    const actions = new Set((await prisma.auditLog.findMany({ where: { OR: [{ actorId: { in: fixtureIds } }, { subjectUserId: { in: fixtureIds } }] } })).map((a) => a.action));
    for (const expected of ["auth.login", "auth.login_failed", "password.changed", "password.reset_requested", "profile.updated", "user.created", "user.status.changed", "invitation.created"]) {
      expect(actions.has(expected), expected).toBe(true);
    }
  });
});
