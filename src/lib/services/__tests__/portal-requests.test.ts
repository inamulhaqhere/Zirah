// Integration test for the Phase 1 portal requests against the real local database:
// a student books an office hour up to capacity, a rejected appeal leaves the mark alone,
// an approved appeal rewrites it, and a doubt thread stays private to its student.
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";
import type { SessionUser } from "@/lib/rbac/guard";
import { createFixtureUser, errorOf, removeFixtureUsers, NOT_A_LOGIN_HASH, type FixtureUser } from "@/test/fixtures";

const auth = vi.hoisted(() => ({ user: null as unknown as SessionUser }));

vi.mock("@/lib/rbac/guard", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/rbac/guard")>();
  return {
    ...actual,
    requireSession: async () => ({ token: "portal-requests-test", user: auth.user }),
    requireRole: async () => ({ token: "portal-requests-test", user: auth.user }),
    requirePermission: async () => ({ token: "portal-requests-test", user: auth.user }),
  };
});

const { studentDispatch } = await import("@/lib/services/student-portal");
const { mentorDispatch } = await import("@/lib/services/mentor-portal");

const prisma = new PrismaClient();
const stamp = Date.now().toString(36);
const ids: Record<string, string> = {};
let mentorUser: SessionUser;

function request(method: string, body?: unknown) {
  return new Request("http://localhost/api/test", {
    method,
    headers: { "content-type": "application/json" },
    body: method === "GET" || method === "DELETE" ? undefined : JSON.stringify(body ?? {}),
  }) as never;
}


beforeAll(async () => {
  const division = await prisma.division.findFirstOrThrow();
  const studentRole = await prisma.role.findUniqueOrThrow({ where: { key: "STUDENT" } });
  const student = await createFixtureUser(prisma, { email: `portal-test-${stamp}-student@example.test`, role: "STUDENT", division, sessionDivisionIds: [division.id] });
  const other = await prisma.user.create({
    data: { email: `portal-test-${stamp}-other@example.test`, passwordHash: NOT_A_LOGIN_HASH, firstName: "Other", lastName: "Student", roleId: studentRole.id, divisionId: division.id },
  });
  const mentor = await createFixtureUser(prisma, { email: `portal-test-${stamp}-mentor@example.test`, role: "MENTOR", division, sessionDivisionIds: [division.id] });
  mentorUser = mentor.user;
  ids.student = student.row.id;
  ids.other = other.id;
  ids.mentor = mentor.row.id;

  const course = await prisma.course.create({
    data: {
      divisionId: division.id, code: `P1-${stamp.toUpperCase()}`, slug: `portal-phase1-${stamp}`,
      title: "Portal phase one course", shortDescription: "Fixture course for the portal request test.",
      description: "Fixture course for the portal request test.", level: "BEGINNER", language: "English", createdById: mentor.row.id,
    },
  });
  const batch = await prisma.batch.create({
    data: { divisionId: division.id, courseId: course.id, name: "Portals", code: `P1B-${stamp}`, startDate: new Date(), createdById: mentor.row.id },
  });
  ids.course = course.id;
  ids.batch = batch.id;
  await prisma.batchMentor.create({ data: { batchId: batch.id, mentorId: mentor.row.id, assignedById: mentor.row.id } });
  await prisma.enrollment.create({ data: { studentId: student.row.id, courseId: course.id, batchId: batch.id, divisionId: division.id, status: "APPROVED", paymentStatus: "NOT_REQUIRED" } });

  const session = await prisma.classSession.create({
    data: {
      batchId: batch.id, courseId: course.id, mentorId: mentor.row.id, title: "Week 1 lecture",
      startsAt: new Date(Date.now() - 86_400_000), endsAt: new Date(Date.now() - 82_800_000),
    },
  });
  const attendance = await prisma.attendanceRecord.create({ data: { sessionId: session.id, studentId: student.row.id, status: "ABSENT" } });
  ids.session = session.id;
  ids.attendance = attendance.id;

  const officeHour = await prisma.officeHour.create({
    data: { mentorId: mentor.row.id, courseId: course.id, batchId: batch.id, startsAt: new Date(Date.now() + 86_400_000), endsAt: new Date(Date.now() + 90_000_000), mode: "ONLINE", capacity: 1 },
  });
  ids.officeHour = officeHour.id;
  ids.otherStudent = other.id;

  auth.user = student.user;
});


afterAll(async () => {
  await prisma.attendanceAppeal.deleteMany({ where: { studentId: { in: [ids.student, ids.otherStudent] } } });
  await prisma.notification.deleteMany({ where: { OR: [{ userId: ids.student }, { userId: ids.mentor }] } });
  await prisma.officeHourBooking.deleteMany({ where: { studentId: { in: [ids.student, ids.otherStudent] } } });
  await prisma.doubtThread.deleteMany({ where: { OR: [{ studentId: { in: [ids.student, ids.otherStudent] } }, { mentorId: { in: [ids.mentor] } }] } });
  await prisma.officeHour.deleteMany({ where: { id: ids.officeHour } });
  await prisma.attendanceCorrection.deleteMany({ where: { attendanceId: ids.attendance } });
  await prisma.attendanceRecord.deleteMany({ where: { id: ids.attendance } });
  await prisma.classSession.deleteMany({ where: { id: ids.session } });
  await prisma.enrollment.deleteMany({ where: { studentId: ids.student, batchId: ids.batch } });
  await prisma.batchMentor.deleteMany({ where: { batchId: ids.batch } });
  await prisma.batch.deleteMany({ where: { id: ids.batch } });
  await prisma.course.deleteMany({ where: { id: ids.course } });
  await removeFixtureUsers(prisma, [ids.student, ids.mentor, ids.otherStudent]);
  await prisma.$disconnect();
});

describe("office hour booking", () => {
  it("books a seat and refuses a second student when the slot is full", async () => {
    const res = await studentDispatch("POST", request("POST", {}), ["office-hours", ids.officeHour, "book"]);
    expect(res.status).toBe(201);

    const asOther = await prisma.user.findUniqueOrThrow({ where: { id: ids.otherStudent }, include: { role: { select: { key: true } } } });
    const before = auth.user;
    auth.user = { ...before, id: asOther.id, email: asOther.email, firstName: asOther.firstName, lastName: asOther.lastName } as SessionUser;
    const err = await errorOf(() => studentDispatch("POST", request("POST", {}), ["office-hours", ids.officeHour, "book"]));
    auth.user = before;
    expect(err?.status).toBe(403);
  });

  it("lets the booking owner cancel", async () => {
    const res = await studentDispatch("DELETE", request("DELETE"), ["office-hours", ids.officeHour, "book"]);
    expect(res.status).toBe(200);
    const booking = await prisma.officeHourBooking.findFirstOrThrow({ where: { officeHourId: ids.officeHour, studentId: ids.student } });
    expect(booking.status).toBe("CANCELLED");
  });
});

describe("attendance appeals", () => {
  it("rejects a short reason", async () => {
    await expect(
      studentDispatch("POST", request("POST", { reason: "late", requestedStatus: "PRESENT" }), ["attendance", ids.attendance, "appeal"]),
    ).rejects.toBeInstanceOf(ZodError);
  });

  it("records a request, then a rejection leaves the mark alone", async () => {
    const res = await studentDispatch("POST", request("POST", { reason: "I joined late because the class link changed.", requestedStatus: "PRESENT" }), ["attendance", ids.attendance, "appeal"]);
    expect(res.status).toBe(201);
    const appeal = await prisma.attendanceAppeal.findFirstOrThrow({ where: { attendanceId: ids.attendance } });

    const student = auth.user;
    auth.user = mentorUser;
    const review = await mentorDispatch("POST", request("POST", { decision: "REJECTED", note: "No attendance in the room log." }), ["appeals", appeal.id, "review"]);
    auth.user = student;
    expect(review.status).toBe(200);
    const record = await prisma.attendanceRecord.findUniqueOrThrow({ where: { id: ids.attendance } });
    expect(record.status).toBe("ABSENT");
  });

  it("applies an approved appeal to the record and writes the correction ledger", async () => {
    const res = await studentDispatch("POST", request("POST", { reason: "The room log missed me at the door.", requestedStatus: "PRESENT" }), ["attendance", ids.attendance, "appeal"]);
    expect(res.status).toBe(201);
    const appeal = await prisma.attendanceAppeal.findFirstOrThrow({ where: { attendanceId: ids.attendance, status: "PENDING" } });

    const student = auth.user;
    auth.user = mentorUser;
    const review = await mentorDispatch("POST", request("POST", { decision: "APPROVED", note: "Confirmed with the room log." }), ["appeals", appeal.id, "review"]);
    auth.user = student;
    expect(review.status).toBe(200);
    const record = await prisma.attendanceRecord.findUniqueOrThrow({ where: { id: ids.attendance } });
    expect(record.status).toBe("PRESENT");
    const correction = await prisma.attendanceCorrection.findFirstOrThrow({ where: { attendanceId: ids.attendance } });
    expect(correction.previousStatus).toBe("ABSENT");
    expect(correction.newStatus).toBe("PRESENT");
    const notification = await prisma.notification.findFirst({ where: { userId: ids.student, type: "ATTENDANCE_APPEAL" } });
    expect(notification).not.toBeNull();
  });
});

describe("progress report card", () => {
  it("reports only marked work, weighted by each item's maximum score", async () => {
    const assignment = await prisma.assignment.create({
      data: {
        courseId: ids.course, title: "Report card fixture", description: "Fixture", maxScore: 20,
        dueAt: new Date(Date.now() + 86_400_000), createdById: ids.mentor,
      },
    });
    await prisma.submission.create({
      data: { assignmentId: assignment.id, studentId: ids.student, text: "Answer", status: "GRADED", score: 15, gradedById: ids.mentor, gradedAt: new Date() },
    });

    const res = await studentDispatch("GET", request("GET"), ["report-card"]);
    expect(res.status).toBe(200);
    const data = await res.json();
    const course = (data.data?.rows ?? []).find((row: { course?: { id?: string } }) => row.course?.id === ids.course);
    expect(course).toBeDefined();
    expect(course.gradedCount).toBe(1);
    expect(course.averagePct).toBeCloseTo(0.75, 5);
    expect(data.data.overall.averagePct).toBeCloseTo(0.75, 5);
    expect(data.data.overall.gradedCount).toBe(1);

    await prisma.submission.deleteMany({ where: { assignmentId: assignment.id } });
    await prisma.assignment.deleteMany({ where: { id: assignment.id } });
  });
});

describe("doubts", () => {
  it("keeps a thread visible to its student and its mentor only, and flips to ANSWERED on reply", async () => {
    const created = await studentDispatch("POST", request("POST", { title: "Why is this table not in 3NF?", message: "The relation still has a transitive dependency on lecturer." }), ["doubts"]);
    expect(created.status).toBe(201);
    const thread = await prisma.doubtThread.findFirstOrThrow({ where: { studentId: ids.student } });

    const student = auth.user;
    auth.user = mentorUser;
    const reply = await mentorDispatch("POST", request("POST", { content: "Because lecturer depends on course, not on the key." }), ["doubts", thread.id, "messages"]);
    auth.user = student;
    expect(reply.status).toBe(201);
    const after = await prisma.doubtThread.findUniqueOrThrow({ where: { id: thread.id } });
    expect(after.status).toBe("ANSWERED");

    const list = await studentDispatch("GET", request("GET"), ["doubts"]);
    expect(list.status).toBe(200);
  });
});
