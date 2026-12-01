// Integration test for in-app notifications against the real local database: a writer creates the row,
// the reader scopes it to its owner, and read state round-trips through the service.
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/lib/rbac/guard";
import { errorOf } from "@/test/fixtures";

const auth = vi.hoisted(() => ({ user: null as unknown as SessionUser }));

vi.mock("@/lib/rbac/guard", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/rbac/guard")>();
  return { ...actual, requireSession: async () => ({ token: "notification-test-session", user: auth.user }) };
});

const { activatePaidEnrollment } = await import("@/lib/services/academic-admin");
const { listMine, markRead, notify } = await import("@/lib/services/notifications");

const prisma = new PrismaClient();
const stamp = Date.now().toString(36);
const ids = { student: "", other: "", course: "" };

beforeAll(async () => {
  const division = await prisma.division.findFirstOrThrow();
  const studentRole = await prisma.role.findUniqueOrThrow({ where: { key: "STUDENT" } });
  const student = await prisma.user.create({
    data: { email: `notify-test-${stamp}-student@example.test`, passwordHash: "scrypt$integration-test$not-a-real-login", firstName: "Notify", lastName: "Student", roleId: studentRole.id, divisionId: division.id },
  });
  const other = await prisma.user.create({
    data: { email: `notify-test-${stamp}-other@example.test`, passwordHash: "scrypt$integration-test$not-a-real-login", firstName: "Notify", lastName: "Other", roleId: studentRole.id, divisionId: division.id },
  });
  const course = await prisma.course.create({
    data: {
      divisionId: division.id,
      code: `NOTIFY-${stamp.toUpperCase()}`,
      slug: `notify-test-${stamp}`,
      title: "Notification test course",
      shortDescription: "Fixture course for the notification test.",
      description: "Fixture course for the notification test.",
      level: "BEGINNER",
      language: "English",
      createdById: student.id,
    },
  });
  const enrollment = await prisma.enrollment.create({
    data: { studentId: student.id, courseId: course.id, divisionId: division.id, status: "PAYMENT_PENDING", paymentStatus: "AWAITING_PAYMENT" },
  });
  ids.student = student.id;
  ids.other = other.id;
  ids.course = course.id;

  await prisma.$transaction((tx) => activatePaidEnrollment(tx, enrollment.id));
  auth.user = { id: student.id, email: student.email, firstName: student.firstName, lastName: student.lastName, roleKey: "STUDENT", divisionIds: [division.id], rolePermissionKeys: [], extraPermissionKeys: [] } as unknown as SessionUser;
});

afterAll(async () => {
  await prisma.notification.deleteMany({ where: { userId: { in: [ids.student, ids.other] } } });
  await prisma.enrollment.deleteMany({ where: { studentId: ids.student } });
  await prisma.course.deleteMany({ where: { id: ids.course } });
  await prisma.user.deleteMany({ where: { id: { in: [ids.student, ids.other] } } });
  await prisma.$disconnect();
});

describe("in-app notifications", () => {
  it("a verified payment writes one notification for the student", async () => {
    const rows = await prisma.notification.findMany({ where: { userId: ids.student } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ type: "PAYMENT", title: "Payment confirmed", href: "/portal/student/courses" });
    expect(rows[0].body).toContain("Notification test course");
  });

  it("lists only the signed-in user's notifications with an unread count", async () => {
    await notify({ userId: ids.other, type: "ENROLLMENT", title: "Someone else's row" });
    const mine = await listMine();
    expect(mine.unread).toBe(1);
    expect(mine.items.map((row) => row.title)).toEqual(["Payment confirmed"]);
  });

  it("refuses to mark another user's notification as read", async () => {
    const foreign = await prisma.notification.findFirstOrThrow({ where: { userId: ids.other } });
    const error = await errorOf(() => markRead({ id: foreign.id }));
    expect(error?.status).toBe(400);
    const untouched = await prisma.notification.findUniqueOrThrow({ where: { id: foreign.id } });
    expect(untouched.readAt).toBeNull();
  });

  it("marks every notification read and resets the unread count", async () => {
    const result = await markRead({});
    expect(result.unread).toBe(0);
    const mine = await listMine();
    expect(mine.items.every((row) => row.readAt !== null)).toBe(true);
  });
});
