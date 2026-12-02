// One student, read from the console: identity, enrollments, money, attendance
// and grades in a single record an admin can act on from a support call.
import { prisma } from "@/lib/db/client";
import { forbidden, notFound } from "@/lib/api/handler";
import { divisionScope, type SessionUser } from "@/lib/rbac/guard";

export async function studentDossier(user: SessionUser, studentId: string) {
  const profile = await prisma.user.findUnique({
    where: { id: studentId },
    select: {
      id: true, firstName: true, lastName: true, email: true, phone: true, status: true,
      country: true, timezone: true, createdAt: true, lastLoginAt: true,
      role: { select: { key: true, name: true } },
    },
  });
  if (!profile) throw notFound("Student not found.");

  const scope = divisionScope(user);
  const [enrollments, payments, attendance, submissions, certificates, timeline] = await Promise.all([
    prisma.enrollment.findMany({
      where: { studentId, ...(scope ? { divisionId: { in: scope } } : {}) },
      include: {
        course: { select: { id: true, title: true, code: true } },
        batch: { select: { id: true, name: true, code: true } },
        division: { select: { id: true, code: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.paymentRecord.findMany({
      where: { studentId, ...(scope ? { enrollment: { divisionId: { in: scope } } } : {}) },
      include: { enrollment: { select: { course: { select: { title: true, code: true } } } } },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.attendanceRecord.findMany({
      where: { studentId },
      include: { session: { select: { id: true, title: true, startsAt: true } } },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    prisma.submission.findMany({
      where: { studentId },
      include: { assignment: { select: { id: true, title: true, maxScore: true } } },
      orderBy: { submittedAt: "desc" },
      take: 50,
    }),
    prisma.certificate.findMany({
      where: { studentId },
      select: { id: true, certificateId: true, status: true, issueDate: true, courseTitle: true },
      orderBy: { issueDate: "desc" },
      take: 20,
    }),
    prisma.timelineEvent.findMany({ where: { studentId }, orderBy: { occurredAt: "desc" }, take: 40 }),
  ]);

  if (scope && enrollments.length === 0) throw forbidden("This student is outside your divisions.");

  const counted = attendance.filter((a) => a.status !== "EXCUSED");
  const present = counted.filter((a) => a.status === "PRESENT" || a.status === "LATE" || a.status === "PARTIAL").length;

  return {
    profile,
    enrollments,
    payments,
    attendance: attendance.slice(0, 40),
    attendanceSummary: {
      sessions: counted.length,
      present,
      absent: counted.length - present,
      rate: counted.length ? present / counted.length : null,
    },
    submissions,
    certificates,
    timeline,
  };
}
