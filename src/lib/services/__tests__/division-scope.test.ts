// Integration tests for division scoping (authorization boundaries) against the real local database.
// The suite creates its own clearly named rows and removes them afterwards; it never touches demo data.
import { PrismaClient, type DivisionCode, type Prisma, type RoleKey } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SessionUser } from "@/lib/auth/session";
import { omit } from "@/lib/api/request";
import { ensureBaseData } from "@/lib/db/seed-base";
import { createInquiry, listInquiries, updateInquiryStatus } from "@/lib/services/admin-inquiries";
import { reportAttendance, reportCourses, reportInterventions, reportMentors, reportOverview } from "@/lib/services/admin-reports";
import { listUsers, toAdminUser } from "@/lib/services/admin-users";

const prisma = new PrismaClient();
const stamp = Date.now().toString(36);
const email = (name: string) => `scope-test-${stamp}-${name}@example.test`;
const info = { ip: "127.0.0.1", userAgent: "integration-test", headers: null };
const statusOf = async (fn: () => Promise<unknown>) => {
  try {
    await fn();
    return 200;
  } catch (e) {
    return (e as { status?: number }).status ?? -1;
  }
};

type ReportQuery = { divisionId?: string; from?: Date; to?: Date };

const TEST_USER_INCLUDE = { role: { select: { key: true } }, division: { select: { code: true, name: true } } } as const;
type TestUserRow = Prisma.UserGetPayload<{ include: typeof TEST_USER_INCLUDE }>;
type TestUser = { row: TestUserRow; user: SessionUser };

async function createUser(name: string, role: RoleKey, divisionId: string | null, divisionIds: string[], divisionCode: DivisionCode | null): Promise<TestUser> {
  const roleRow = await prisma.role.findUniqueOrThrow({ where: { key: role } });
  const row = await prisma.user.create({
    data: { email: email(name), passwordHash: "scrypt$integration-test$not-a-real-login", firstName: "Scope", lastName: "Test", roleId: roleRow.id, divisionId },
    include: TEST_USER_INCLUDE,
  });
  const user: SessionUser = {
    ...omit(row, ["passwordHash", "role"]),
    roleKey: row.role.key,
    extraPermissionKeys: [],
    rolePermissionKeys: [],
    divisionCode,
    divisionIds,
  };
  return { row, user };
}

const createdUserIds: string[] = [];
const divisionIds: Record<DivisionCode, string> = { NATIONAL: "", INTERNATIONAL: "" };
let superAdmin: TestUser;
let nationalManager: TestUser;
let noDivisionStaff: TestUser;
let inquiryIds: { national: string; international: string; general: string };

beforeAll(async () => {
  await ensureBaseData();
  for (const d of await prisma.division.findMany({ where: { code: { in: ["NATIONAL", "INTERNATIONAL"] } } })) divisionIds[d.code as DivisionCode] = d.id;
  expect(divisionIds.NATIONAL && divisionIds.INTERNATIONAL).toBeTruthy();

  superAdmin = await createUser("superadmin", "SUPER_ADMIN", null, [], null);
  nationalManager = await createUser("national-manager", "ACADEMIC_MANAGER", divisionIds.NATIONAL, [divisionIds.NATIONAL], "NATIONAL");
  noDivisionStaff = await createUser("no-division-staff", "ACADEMIC_MANAGER", divisionIds.INTERNATIONAL, [], "INTERNATIONAL");
  await createUser("national-student", "STUDENT", divisionIds.NATIONAL, [divisionIds.NATIONAL], "NATIONAL");
  await createUser("international-student", "STUDENT", divisionIds.INTERNATIONAL, [divisionIds.INTERNATIONAL], "INTERNATIONAL");
  createdUserIds.push(...(await prisma.user.findMany({ where: { email: { startsWith: `scope-test-${stamp}-` } }, select: { id: true } })).map((u) => u.id));

  inquiryIds = {
    national: (await createInquiry({ name: "N", email: "n@example.test", subject: "scope test", message: "national", divisionInterest: "NATIONAL" })).id,
    international: (await createInquiry({ name: "I", email: "i@example.test", subject: "scope test", message: "international", divisionInterest: "INTERNATIONAL" })).id,
    general: (await createInquiry({ name: "G", email: "g@example.test", subject: "scope test", message: "general" })).id,
  };
});

afterAll(async () => {
  await prisma.auditLog.deleteMany({ where: { OR: [{ actorId: { in: createdUserIds } }, { subjectUserId: { in: createdUserIds } }] } });
  await prisma.inquiry.deleteMany({ where: { id: { in: Object.values(inquiryIds) } } });
  await prisma.userPermission.deleteMany({ where: { OR: [{ userId: { in: createdUserIds } }, { grantedById: { in: createdUserIds } }] } });
  await prisma.userDivisionAccess.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.session.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.$disconnect();
});

describe("inquiries are scoped to the reader's divisions", () => {
  it("lets SUPER_ADMIN list every inquiry, including general ones", async () => {
    const ids = (await listInquiries(superAdmin.user, { q: "scope test", pageSize: 100 })).data.map((i) => i.id);
    expect(ids).toEqual(expect.arrayContaining(Object.values(inquiryIds)));
  });

  it("shows a division manager only inquiries for that division", async () => {
    const result = await listInquiries(nationalManager.user, { q: "scope test", pageSize: 100 });
    const ids = result.data.map((i) => i.id);
    expect(ids).toContain(inquiryIds.national);
    expect(ids).not.toContain(inquiryIds.international);
    // General inquiries carry no division and are reserved for SUPER_ADMIN.
    expect(ids).not.toContain(inquiryIds.general);
  });

  it("shows nothing to a staff member without any division", async () => {
    expect((await listInquiries(noDivisionStaff.user, { q: "scope test", pageSize: 100 })).total).toBe(0);
  });

  it("refuses to update an inquiry of another division (403) but allows its own", async () => {
    expect(await statusOf(() => updateInquiryStatus(nationalManager.user, inquiryIds.international, "IN_PROGRESS", undefined, info))).toBe(403);
    expect(await statusOf(() => updateInquiryStatus(nationalManager.user, inquiryIds.general, "IN_PROGRESS", undefined, info))).toBe(403);
    expect((await prisma.inquiry.findUniqueOrThrow({ where: { id: inquiryIds.international } })).status).toBe("NEW");

    const own = await updateInquiryStatus(nationalManager.user, inquiryIds.national, "IN_PROGRESS", "handled", info);
    expect(own.status).toBe("IN_PROGRESS");
    expect(own.handledById).toBe(nationalManager.user.id);
  });
});

describe("reports are scoped to the reader's divisions", () => {
  const window = { from: new Date(Date.now() - 30 * 86_400_000), to: new Date(Date.now() + 86_400_000) };
  const everyReport = (actor: SessionUser, q: ReportQuery = {}) => [
    () => reportOverview(actor, q),
    () => reportMentors(actor, q),
    () => reportAttendance(actor, q),
    () => reportCourses(actor, q),
    () => reportInterventions(actor, q),
  ];

  it("counts only the manager's own division, with and without a date range", async () => {
    for (const q of [{}, window]) {
      const overview = await reportOverview(nationalManager.user, q);
      expect(overview.scope.divisionIds).toEqual([divisionIds.NATIONAL]);
      // Exactly this suite's NATIONAL student; never the SUPER_ADMIN, the INTERNATIONAL users or other divisions' rows.
      expect(overview.users.byRole.STUDENT ?? 0).toBeGreaterThanOrEqual(1);
      expect(overview.users.byRole.SUPER_ADMIN ?? 0).toBe(0);
      expect(overview.users.total).toBe(await prisma.user.count({ where: { divisionId: divisionIds.NATIONAL } }));
    }
  });

  it("runs every raw-SQL report for a scoped reader with a date filter", async () => {
    for (const run of everyReport(nationalManager.user, window)) await expect(run()).resolves.not.toThrow();
  });

  it("never lists rows of another division", async () => {
    const courses = await reportCourses(nationalManager.user, {});
    expect(courses.data.every((c) => c.divisionCode === "NATIONAL")).toBe(true);
    expect((await reportAttendance(nationalManager.user, window)).byDivision.every((d) => d.code === "NATIONAL")).toBe(true);
    expect((await reportMentors(nationalManager.user, window)).data.every((m) => m.divisionCode === "NATIONAL")).toBe(true);
  });

  it("refuses an explicit division outside the reader's scope (403) for every report", async () => {
    for (const run of everyReport(nationalManager.user, { divisionId: divisionIds.INTERNATIONAL })) {
      expect(await statusOf(run)).toBe(403);
    }
  });

  it("returns empty aggregates rather than everything for a staff member without divisions", async () => {
    for (const run of everyReport(noDivisionStaff.user, window)) await expect(run()).resolves.not.toThrow();
    expect((await reportOverview(noDivisionStaff.user, {})).users.total).toBe(0);
    expect((await reportCourses(noDivisionStaff.user, {})).data).toHaveLength(0);
  });

  it("treats SUPER_ADMIN as unrestricted", async () => {
    const overview = await reportOverview(superAdmin.user, {});
    expect(overview.scope.divisionIds).toBeNull();
    expect(overview.users.byRole.SUPER_ADMIN).toBeGreaterThanOrEqual(1);
  });
});

describe("user lists and serializers", () => {
  it("lists only users of the manager's division", async () => {
    const result = await listUsers(nationalManager.user, { pageSize: 100 });
    expect(result.data.length).toBeGreaterThan(0);
    expect(result.data.every((u) => u.divisionCode === "NATIONAL")).toBe(true);
    expect(result.data.some((u) => u.roleKey === "SUPER_ADMIN")).toBe(false);
  });

  it("never exposes the password hash", () => {
    const view = toAdminUser(nationalManager.row);
    expect(view).not.toHaveProperty("passwordHash");
    expect(JSON.stringify(view)).not.toContain("scrypt$");
  });
});
