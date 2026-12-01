// Integration test for the two staff-facing notification writers: a rejected payment rings the
// student's bell, and a new inquiry rings the bell of the staff who can act on it in that division.
import { NextRequest } from "next/server";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SessionUser } from "@/lib/rbac/guard";
import { createInquiry } from "@/lib/services/admin-inquiries";
import { reviewPayment } from "@/lib/services/admin-payments";

const prisma = new PrismaClient();
const stamp = Date.now().toString(36);
const ids = { student: "", manager: "", outsider: "", course: "", payment: "", inquiry: "" };

beforeAll(async () => {
  const division = await prisma.division.findUniqueOrThrow({ where: { code: "NATIONAL" } });
  const otherDivision = await prisma.division.findUniqueOrThrow({ where: { code: "INTERNATIONAL" } });
  const studentRole = await prisma.role.findUniqueOrThrow({ where: { key: "STUDENT" } });
  const managerRole = await prisma.role.findUniqueOrThrow({ where: { key: "ACADEMIC_MANAGER" } });
  const passwordHash = "scrypt$integration-test$not-a-real-login";

  const student = await prisma.user.create({
    data: { email: `staff-notify-${stamp}-student@example.test`, passwordHash, firstName: "Reject", lastName: "Student", roleId: studentRole.id, divisionId: division.id },
  });
  const manager = await prisma.user.create({
    data: { email: `staff-notify-${stamp}-manager@example.test`, passwordHash, firstName: "Inquiry", lastName: "Manager", roleId: managerRole.id, divisionId: division.id },
  });
  const outsider = await prisma.user.create({
    data: { email: `staff-notify-${stamp}-outsider@example.test`, passwordHash, firstName: "Other", lastName: "Manager", roleId: managerRole.id, divisionId: otherDivision.id },
  });
  const course = await prisma.course.create({
    data: {
      divisionId: division.id,
      code: `SNOTIFY-${stamp.toUpperCase()}`,
      slug: `staff-notify-test-${stamp}`,
      title: "Staff notification test course",
      shortDescription: "Fixture course for the staff notification test.",
      description: "Fixture course for the staff notification test.",
      level: "BEGINNER",
      language: "English",
      createdById: student.id,
    },
  });
  const enrollment = await prisma.enrollment.create({
    data: { studentId: student.id, courseId: course.id, divisionId: division.id, status: "PAYMENT_PENDING", paymentStatus: "AWAITING_PAYMENT" },
  });
  const payment = await prisma.paymentRecord.create({
    data: { enrollmentId: enrollment.id, studentId: student.id, amount: 5000, currency: "PKR", status: "PENDING", provider: "BANK_TRANSFER" },
  });
  ids.student = student.id;
  ids.manager = manager.id;
  ids.outsider = outsider.id;
  ids.course = course.id;
  ids.payment = payment.id;
});

afterAll(async () => {
  const userIds = [ids.student, ids.manager, ids.outsider];
  await prisma.notification.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.inquiry.deleteMany({ where: { id: ids.inquiry } });
  await prisma.paymentRecord.deleteMany({ where: { studentId: ids.student } });
  await prisma.enrollment.deleteMany({ where: { studentId: ids.student } });
  await prisma.inquiry.deleteMany({ where: { subject: `Staff notify ${stamp}` } });
  await prisma.course.deleteMany({ where: { id: ids.course } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.$disconnect();
});

describe("staff notifications", () => {
  it("a rejected payment tells the student why, and leaves the receipt rejected", async () => {
    const actor = { id: ids.manager, email: "manager@example.test", firstName: "Inquiry", lastName: "Manager", roleKey: "SUPER_ADMIN", divisionIds: [], rolePermissionKeys: [], extraPermissionKeys: [] } as unknown as SessionUser;
    const req = new NextRequest("http://localhost/api/admin/payments/review", {
      method: "POST",
      body: JSON.stringify({ decision: "REJECT", reason: "The receipt is unreadable." }),
      headers: { "content-type": "application/json" },
    });

    await reviewPayment(req, ids.payment, actor);

    const rows = await prisma.notification.findMany({ where: { userId: ids.student } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ type: "PAYMENT", href: "/portal/student/payments" });
    expect(rows[0].body).toContain("The receipt is unreadable.");
    const record = await prisma.paymentRecord.findUniqueOrThrow({ where: { id: ids.payment } });
    expect(record.status).toBe("FAILED");
  });

  it("a new inquiry rings the bell of managers in that division only", async () => {
    const created = await createInquiry({
      name: "Ayesha Khan",
      email: "ayesha@example.test",
      subject: `Staff notify ${stamp}`,
      message: "Which course suits a beginner?",
      divisionInterest: "NATIONAL",
    });
    ids.inquiry = created.id;

    const managerBell = await prisma.notification.findMany({ where: { userId: ids.manager, type: "INQUIRY" } });
    expect(managerBell).toHaveLength(1);
    expect(managerBell[0]).toMatchObject({ title: "New inquiry", href: "/admin/inquiries" });
    expect(managerBell[0].body).toContain("Ayesha Khan");

    const outsiderBell = await prisma.notification.findMany({ where: { userId: ids.outsider, type: "INQUIRY" } });
    expect(outsiderBell).toHaveLength(0);
  });
});
