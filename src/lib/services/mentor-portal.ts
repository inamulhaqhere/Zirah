// Mentor portal API. Mentors only reach students and content of their own assigned batches.
import { z } from "zod";
import type { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { requirePermission, requireRole, requireSession, canAccessStudent, isMentorOfCourse } from "@/lib/rbac/guard";
import { ok, notFound, badRequest, conflict, forbidden, parseBody } from "@/lib/api/handler";
import { audit, sanitizeSnapshot } from "@/lib/audit";
import { auditRequest, clientInfo } from "@/lib/api/request";
import { NOTIFICATION_TYPES, notify } from "./notifications";
import { sendGradedEmail } from "@/lib/email/messages";

const id = z.string().min(1);
const gradeSchema = z.object({ score: z.coerce.number().min(0).max(1000), feedback: z.string().max(8000).optional() });
const alertSchema = z.object({
  studentId: id, courseId: id.optional(), batchId: id.optional(),
  type: z.enum(["DECLINING_ATTENDANCE", "FALLING_GRADES", "ASSIGNMENT_DELAYS", "INCOMPLETE_LABS", "LOW_PARTICIPATION"]),
  severity: z.enum(["LOW", "MEDIUM", "HIGH"]).default("MEDIUM"), message: z.string().min(3).max(4000),
});
const availabilitySchema = z.object({
  dayOfWeek: z.coerce.number().int().min(0).max(6), startMinute: z.coerce.number().int().min(0).max(1439),
  endMinute: z.coerce.number().int().min(1).max(1440), effectiveFrom: z.coerce.date(),
  effectiveTo: z.coerce.date().optional().nullable(), timezone: z.string().max(60).default("Asia/Karachi"),
});
const officeHourSchema = z.object({
  startsAt: z.coerce.date(), endsAt: z.coerce.date(), courseId: id.optional().nullable(), batchId: id.optional().nullable(),
  mode: z.string().max(30).default("ONLINE"), location: z.string().max(300).optional().nullable(),
});
const leaveSchema = z.object({ startDate: z.coerce.date(), endDate: z.coerce.date(), reason: z.string().min(3).max(4000) });
const mentorAssignmentSchema = z.object({
  courseId: id,
  moduleId: id.optional().nullable(),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(3).max(8000),
  type: z.enum(["FILE", "TEXT", "URL"]).default("FILE"),
  maxScore: z.coerce.number().min(1).max(1000).default(100),
  availableFrom: z.coerce.date().optional().nullable(),
  dueAt: z.coerce.date(),
  allowLate: z.boolean().default(true),
  latePenaltyPct: z.coerce.number().int().min(0).max(100).default(0),
});

const feedbackSchema = z.object({
  studentId: id, courseId: id.optional(), category: z.enum(["FEEDBACK", "PRAISE", "CONCERN", "IMPROVEMENT"]).default("FEEDBACK"),
  message: z.string().min(3).max(8000), sessionId: id.optional(),
});

async function mentorCourseIds(userId: string): Promise<string[]> {
  const rows = await prisma.batchMentor.findMany({ where: { mentorId: userId }, include: { batch: { select: { courseId: true } } } });
  return [...new Set(rows.map((r) => r.batch.courseId))];
}

async function assertMentorCourse(userId: string, courseId: string) {
  const user = { id: userId, roleKey: "MENTOR" } as never;
  if (!(await isMentorOfCourse(user, courseId))) throw forbidden("This course is not assigned to you.");
}

export async function mentorDispatch(method: string, req: NextRequest, path: string[]): Promise<Response> {
  const { user } = await requireRole(["MENTOR", "ACADEMIC_MANAGER", "SUPER_ADMIN"]);
  const [head, second, third] = path;
  const isManager = user.roleKey !== "MENTOR";

  if (method === "GET" && head === "overview" && path.length === 1) {
    const courseIds = isManager ? [] : await mentorCourseIds(user.id);
    const [batches, sessions, pendingSubmissions, pendingLabs, openAlerts] = await Promise.all([
      prisma.batchMentor.findMany({
        where: { mentorId: user.id },
        include: { batch: { include: { course: { select: { id: true, title: true, code: true } }, _count: { select: { enrollments: true } } } } },
      }),
      prisma.classSession.findMany({
        where: { mentorId: user.id, endsAt: { gte: new Date() }, status: { not: "CANCELLED" } },
        include: { batch: { select: { id: true, name: true } }, course: { select: { id: true, title: true } } },
        orderBy: { startsAt: "asc" }, take: 10,
      }),
      prisma.submission.count({ where: { gradedAt: null, ...(isManager ? {} : { assignment: { courseId: { in: courseIds } } }) } }),
      prisma.labCompletion.count({ where: { status: "PENDING_REVIEW", ...(isManager ? {} : { lab: { courseId: { in: courseIds } } }) } }),
      prisma.interventionAlert.count({ where: { status: { in: ["OPEN", "UNDER_REVIEW"] }, ...(isManager ? {} : { mentorId: user.id }) } }),
    ]);
    return ok({
      batches: batches.map((b) => ({ ...b.batch, myRole: b.role })),
      upcomingSessions: sessions,
      pendingSubmissions, pendingLabs, openAlerts,
    });
  }

  if (method === "GET" && head === "students" && path.length === 1) {
    await requirePermission("progress.view");
    const enrollments = await prisma.enrollment.findMany({
      where: isManager ? { divisionId: { in: user.divisionIds } } : { batch: { mentors: { some: { mentorId: user.id } } } },
      include: {
        student: { select: { id: true, firstName: true, lastName: true, email: true, status: true } },
        course: { select: { id: true, title: true, code: true } }, batch: { select: { id: true, name: true, code: true } },
      },
      orderBy: { createdAt: "desc" }, take: 300,
    });

    // One batched pass instead of a query per student: attendance time, work past
    // its deadline with nothing handed in, and open high-severity alerts.
    const studentIds = [...new Set(enrollments.map((e) => e.studentId))];
    const courseIds = [...new Set(enrollments.map((e) => e.courseId))];
    const [attendance, pastDue, alerts] = await Promise.all([
      studentIds.length
        ? prisma.attendanceRecord.findMany({
            where: { studentId: { in: studentIds } },
            select: { studentId: true, presentSeconds: true, sessionSeconds: true },
          })
        : Promise.resolve([]),
      courseIds.length
        ? prisma.assignment.findMany({
            where: { courseId: { in: courseIds }, dueAt: { lt: new Date() } },
            select: { courseId: true, submissions: { where: { studentId: { in: studentIds } }, select: { studentId: true } } },
          })
        : Promise.resolve([]),
      studentIds.length
        ? prisma.interventionAlert.findMany({
            where: { studentId: { in: studentIds }, resolvedAt: null },
            select: { studentId: true, severity: true },
          })
        : Promise.resolve([]),
    ]);

    const time = new Map<string, { present: number; total: number }>();
    for (const row of attendance) {
      const acc = time.get(row.studentId) ?? { present: 0, total: 0 };
      acc.present += row.presentSeconds;
      acc.total += row.sessionSeconds;
      time.set(row.studentId, acc);
    }
    // Count overdue items per student against the courses each row is enrolled in.
    const overdueFor = new Map<string, number>();
    for (const row of enrollments) {
      const count = pastDue.filter(
        (a) => a.courseId === row.courseId && !a.submissions.some((s) => s.studentId === row.studentId)
      ).length;
      overdueFor.set(row.studentId, Math.max(overdueFor.get(row.studentId) ?? 0, count));
    }
    const highAlerts = new Map<string, number>();
    for (const a of alerts) {
      if (a.severity !== "HIGH") continue;
      highAlerts.set(a.studentId, (highAlerts.get(a.studentId) ?? 0) + 1);
    }

    return ok(
      enrollments.map((row) => {
        const acc = time.get(row.studentId);
        const rate = acc && acc.total > 0 ? acc.present / acc.total : null;
        const overdue = overdueFor.get(row.studentId) ?? 0;
        const flagged = highAlerts.get(row.studentId) ?? 0;
        const reasons: string[] = [];
        let score = 0;
        if (rate !== null && rate < 0.75) {
          score += Math.round(((0.75 - rate) / 0.75) * 50);
          reasons.push(`Attendance ${Math.round(rate * 100)}%`);
        }
        if (overdue > 0) {
          score += Math.min(30, overdue * 10);
          reasons.push(`${overdue} overdue ${overdue === 1 ? "item" : "items"}`);
        }
        if (flagged > 0) {
          score += Math.min(20, flagged * 20);
          reasons.push(`${flagged} open ${flagged === 1 ? "alert" : "alerts"}`);
        }
        if (Number(row.progressPct) < 25) {
          score += 10;
          reasons.push("Under 25% progress");
        }
        const level = score >= 50 ? "high" : score >= 25 ? "watch" : "ok";
        return { ...row, risk: { score: Math.min(100, score), level, reasons } };
      })
    );
  }
  if (method === "GET" && head === "students" && second) {
    await requirePermission("progress.view");
    if (!(await canAccessStudent(user, second))) throw forbidden("You are not assigned to this student.");
    const [profile, enrollments, submissions, attendance, alerts, feedback, timeline] = await Promise.all([
      prisma.user.findUnique({ where: { id: second }, select: { id: true, firstName: true, lastName: true, email: true, status: true, timezone: true, createdAt: true } }),
      prisma.enrollment.findMany({ where: { studentId: second }, include: { course: { select: { id: true, title: true, code: true } }, batch: { select: { id: true, name: true } } } }),
      prisma.submission.findMany({ where: { studentId: second }, include: { assignment: { select: { id: true, title: true, maxScore: true, courseId: true } } }, orderBy: { submittedAt: "desc" }, take: 50 }),
      prisma.attendanceRecord.findMany({ where: { studentId: second }, include: { session: { select: { id: true, title: true, startsAt: true } } }, orderBy: { createdAt: "desc" }, take: 100 }),
      prisma.interventionAlert.findMany({ where: { studentId: second }, orderBy: { createdAt: "desc" }, take: 50 }),
      prisma.feedback.findMany({ where: { studentId: second }, include: { author: { select: { id: true, firstName: true, lastName: true } } }, orderBy: { createdAt: "desc" }, take: 50 }),
      prisma.timelineEvent.findMany({ where: { studentId: second }, orderBy: { occurredAt: "desc" }, take: 100 }),
    ]);
    if (!profile) throw notFound("Student not found.");
    const total = attendance.reduce((sum, a) => sum + a.sessionSeconds, 0);
    const present = attendance.reduce((sum, a) => sum + a.presentSeconds, 0);
    return ok({ profile, enrollments, submissions, attendance, alerts, feedback, timeline, attendanceRate: total > 0 ? present / total : null });
  }

  if (method === "GET" && head === "grading" && path.length === 1) {
    await requirePermission("grades.view");
    const courseIds = isManager ? [] : await mentorCourseIds(user.id);
    const scope = isManager ? {} : { courseId: { in: courseIds } };
    const [submissions, labs, attempts] = await Promise.all([
      prisma.submission.findMany({
        where: { assignment: scope }, include: {
          assignment: { include: { course: { select: { id: true, title: true, code: true } } } },
          student: { select: { id: true, firstName: true, lastName: true, email: true } },
          fileAsset: { select: { id: true, fileName: true } },
        }, orderBy: { submittedAt: "asc" }, take: 200,
      }),
      prisma.labCompletion.findMany({
        where: { lab: scope }, include: {
          lab: { include: { course: { select: { id: true, title: true, code: true } } } },
          student: { select: { id: true, firstName: true, lastName: true } },
        }, orderBy: { updatedAt: "desc" }, take: 100,
      }),
      prisma.quizAttempt.findMany({
        where: { status: "SUBMITTED", quiz: scope },
        include: { quiz: { select: { id: true, title: true, passingScore: true } }, student: { select: { id: true, firstName: true, lastName: true } } },
        orderBy: { submittedAt: "asc" }, take: 100,
      }),
    ]);
    return ok({ submissions, labs, attempts });
  }
  if (method === "POST" && head === "submissions" && second && third === "grade") {
    const { user: grader } = await requirePermission("grades.grade");
    const input = await parseBody(req, gradeSchema);
    const submission = await prisma.submission.findUnique({
      where: { id: second },
      include: { assignment: { include: { course: true } }, student: { select: { email: true, firstName: true } } },
    });
    if (!submission) throw notFound("Submission not found.");
    if (!isManager) await assertMentorCourse(grader.id, submission.assignment.courseId);
    const max = Number(submission.assignment.maxScore);
    if (input.score > max) throw badRequest(`The score cannot exceed the maximum of ${max}.`);
    const penalty = submission.status === "LATE" ? submission.assignment.latePenaltyPct : 0;
    const finalScore = Math.max(0, input.score * (1 - penalty / 100));
    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.submission.update({
        where: { id: submission.id },
        data: { score: finalScore, feedback: input.feedback ?? null, status: "GRADED", gradedById: grader.id, gradedAt: new Date() },
      });
      await tx.timelineEvent.create({
        data: {
          studentId: submission.studentId, type: "ASSIGNMENT_GRADED", title: `${submission.assignment.title}: ${finalScore.toFixed(1)}/${max}`,
          description: penalty ? `Late penalty of ${penalty}% applied.` : input.feedback?.slice(0, 200) ?? null,
        },
      });
      await audit(tx, {
        actor: grader, action: "submission.grade", entityType: "Submission", entityId: submission.id,
        divisionId: submission.assignment.course.divisionId, subjectUserId: submission.studentId,
        before: { score: submission.score }, after: { score: finalScore, penalty }, request: req,
      });
      return row;
    });
    void sendGradedEmail({
      to: submission.student.email,
      firstName: submission.student.firstName,
      assignmentTitle: submission.assignment.title,
      courseTitle: submission.assignment.course.title,
      score: `${finalScore.toFixed(1)}/${max}`,
      feedback: input.feedback ?? null,
    }).catch(() => undefined);
    return ok(updated);
  }
  if (method === "POST" && head === "attempts" && second && third === "grade") {
    const { user: grader } = await requirePermission("grades.grade");
    const input = await parseBody(req, gradeSchema);
    const attempt = await prisma.quizAttempt.findUnique({ where: { id: second }, include: { quiz: true } });
    if (!attempt) throw notFound("Quiz attempt not found.");
    if (!isManager) await assertMentorCourse(grader.id, attempt.quiz.courseId);
    if (attempt.status !== "SUBMITTED") throw conflict("Only submitted attempts awaiting review can be graded.");
    const maxScore = Number(attempt.maxScore ?? 0);
    if (input.score > maxScore) throw badRequest(`The score cannot exceed ${maxScore}.`);
    const pct = maxScore > 0 ? (input.score / maxScore) * 100 : 0;
    return ok(await prisma.quizAttempt.update({
      where: { id: attempt.id },
      data: { score: input.score, passed: pct >= Number(attempt.quiz.passingScore), status: "GRADED", gradedById: grader.id, gradedAt: new Date() },
    }));
  }
  if (method === "POST" && head === "labs" && second && third === "review") {
    const { user: reviewer } = await requirePermission("labs.manage");
    const input = await parseBody(req, z.object({ decision: z.enum(["COMPLETED", "RETURNED"]), evaluationNotes: z.string().min(3).max(8000) }));
    const completion = await prisma.labCompletion.findUnique({ where: { id: second }, include: { lab: true } });
    if (!completion) throw notFound("Lab completion not found.");
    if (!isManager) await assertMentorCourse(reviewer.id, completion.lab.courseId);
    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.labCompletion.update({
        where: { id: completion.id },
        data: { status: input.decision, evaluationNotes: input.evaluationNotes, reviewedById: reviewer.id, reviewedAt: new Date() },
      });
      if (input.decision === "COMPLETED") {
        await tx.timelineEvent.create({ data: { studentId: completion.studentId, type: "LAB_COMPLETED", title: `Lab completed: ${completion.lab.title}` } });
      }
      return row;
    });
    return ok(updated);
  }

  if (method === "GET" && head === "alerts" && path.length === 1) {
    await requirePermission("alerts.view");
    const rows = await prisma.interventionAlert.findMany({
      where: isManager ? {} : { OR: [{ mentorId: user.id }, { batch: { mentors: { some: { mentorId: user.id } } } }] },
      include: {
        student: { select: { id: true, firstName: true, lastName: true, email: true } },
        course: { select: { id: true, title: true, code: true } }, reviews: { include: { actor: { select: { id: true, firstName: true, lastName: true } } }, orderBy: { createdAt: "desc" } },
      },
      orderBy: { createdAt: "desc" }, take: 200,
    });
    return ok(rows);
  }
  if (method === "POST" && head === "alerts" && path.length === 1) {
    const { user: raiser } = await requirePermission("alerts.review");
    const input = await parseBody(req, alertSchema);
    if (!(await canAccessStudent(raiser, input.studentId))) throw forbidden("You are not assigned to this student.");
    const alert = await prisma.interventionAlert.create({
      data: {
        studentId: input.studentId, courseId: input.courseId ?? null, batchId: input.batchId ?? null,
        type: input.type, severity: input.severity, mentorId: raiser.id, raisedById: raiser.id,
        details: { message: input.message } as Prisma.InputJsonValue,
      },
    });
    await prisma.timelineEvent.create({ data: { studentId: input.studentId, type: "INTERVENTION_OPENED", title: "Improvement plan opened", description: input.message.slice(0, 300) } });
    return ok(alert, 201);
  }
  if (method === "POST" && head === "alerts" && second && third === "review") {
    const { user: reviewer } = await requirePermission("alerts.review");
    const input = await parseBody(req, z.object({ action: z.enum(["ACKNOWLEDGED", "RESOLVED", "DISMISSED", "REOPENED"]), note: z.string().max(4000).optional() }));
    const alert = await prisma.interventionAlert.findUnique({ where: { id: second } });
    if (!alert) throw notFound("Alert not found.");
    if (!isManager && alert.mentorId !== reviewer.id) {
      const shared = alert.batchId ? await prisma.batchMentor.findUnique({ where: { batchId_mentorId: { batchId: alert.batchId, mentorId: reviewer.id } } }) : null;
      if (!shared) throw forbidden("This alert belongs to another mentor.");
    }
    const status = input.action === "ACKNOWLEDGED" ? "UNDER_REVIEW" : input.action === "REOPENED" ? "OPEN" : input.action === "RESOLVED" ? "RESOLVED" : "DISMISSED";
    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.interventionAlert.update({
        where: { id: alert.id },
        data: { status, resolvedById: ["RESOLVED", "DISMISSED"].includes(status) ? reviewer.id : null, resolvedAt: ["RESOLVED", "DISMISSED"].includes(status) ? new Date() : null },
      });
      await tx.interventionReview.create({ data: { alertId: alert.id, actorId: reviewer.id, action: input.action, note: input.note ?? null } });
      if (status === "RESOLVED") {
        await tx.timelineEvent.create({ data: { studentId: alert.studentId, type: "INTERVENTION_RESOLVED", title: "Improvement plan resolved", description: input.note ?? null } });
      }
      return row;
    });
    return ok(updated);
  }

  if (head === "availability") {
    if (method === "GET" && path.length === 1) {
      await requirePermission("availability.manage");
      return ok(await prisma.mentorAvailability.findMany({ where: { mentorId: user.id }, orderBy: [{ dayOfWeek: "asc" }, { startMinute: "asc" }] }));
    }
    if (method === "POST" && path.length === 1) {
      await requirePermission("availability.manage");
      const input = await parseBody(req, availabilitySchema);
      if (input.endMinute <= input.startMinute) throw badRequest("The end time must be after the start time.");
      return ok(await prisma.mentorAvailability.create({ data: { ...input, mentorId: user.id } }), 201);
    }
    if (method === "DELETE" && second) {
      await requirePermission("availability.manage");
      await prisma.mentorAvailability.deleteMany({ where: { id: second, mentorId: user.id } });
      return ok({ deleted: true });
    }
  }
  if (head === "office-hours") {
    if (method === "GET" && path.length === 1) {
      await requirePermission("availability.manage");
      return ok(await prisma.officeHour.findMany({
        where: { mentorId: user.id },
        include: {
          course: { select: { id: true, title: true } }, batch: { select: { id: true, name: true } },
          bookings: {
            where: { status: { in: ["BOOKED", "ATTENDED"] } },
            include: { student: { select: { id: true, firstName: true, lastName: true, email: true } } },
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: { startsAt: "desc" }, take: 100,
      }));
    }
    if (method === "POST" && path.length === 1) {
      await requirePermission("availability.manage");
      const input = await parseBody(req, officeHourSchema);
      if (input.endsAt <= input.startsAt) throw badRequest("The end time must be after the start time.");
      return ok(await prisma.officeHour.create({ data: { ...input, mentorId: user.id } }), 201);
    }
    if (method === "POST" && second && third === "cancel") {
      await requirePermission("availability.manage");
      await prisma.officeHour.updateMany({ where: { id: second, mentorId: user.id }, data: { status: "CANCELLED" } });
      return ok({ cancelled: true });
    }
    if (method === "POST" && second === "bookings" && third) {
      await requirePermission("availability.manage");
      const input = await parseBody(req, z.object({ status: z.enum(["ATTENDED", "CANCELLED"]) }));
      const booking = await prisma.officeHourBooking.findUnique({ where: { id: third }, include: { officeHour: { select: { mentorId: true } } } });
      if (!booking) throw notFound("Booking not found.");
      if (!isManager && booking.officeHour.mentorId !== user.id) throw forbidden("That office hour is not yours.");
      const updated = await prisma.officeHourBooking.update({ where: { id: booking.id }, data: { status: input.status } });
      return ok(updated);
    }
  }
  if (head === "doubts") {
    if (method === "GET" && path.length === 1) {
      const scope = isManager
        ? {}
        : { student: { enrollments: { some: { batch: { mentors: { some: { mentorId: user.id } } } } } } };
      const rows = await prisma.doubtThread.findMany({
        where: scope,
        include: {
          student: { select: { id: true, firstName: true, lastName: true, email: true } },
          course: { select: { id: true, title: true, code: true } },
          messages: { orderBy: { createdAt: "desc" }, take: 1 },
          _count: { select: { messages: true } },
        },
        orderBy: [{ status: "asc" }, { lastMessageAt: "desc" }], take: 100,
      });
      return ok(rows.map((t) => ({
        id: t.id, title: t.title, status: t.status, createdAt: t.createdAt, lastMessageAt: t.lastMessageAt,
        student: t.student, course: t.course, messageCount: t._count.messages,
        lastMessage: t.messages[0] ? { role: t.messages[0].role, content: t.messages[0].content, createdAt: t.messages[0].createdAt } : null,
        unread: !!t.mentorReadAt ? t.mentorReadAt < t.lastMessageAt : (t.messages[0]?.role ?? "student") === "student",
      })));
    }
    if (method === "GET" && second && path.length === 2) {
      const thread = await prisma.doubtThread.findUnique({
        where: { id: second },
        include: {
          student: { select: { id: true, firstName: true, lastName: true, email: true } },
          course: { select: { id: true, title: true, code: true } },
          mentor: { select: { id: true, firstName: true, lastName: true } },
          messages: { orderBy: { createdAt: "asc" }, include: { author: { select: { id: true, firstName: true, lastName: true } } } },
        },
      });
      if (!thread) throw notFound("Thread not found.");
      if (!(await canAccessStudent(user, thread.studentId))) throw forbidden("You are not assigned to this student.");
      await prisma.doubtThread.update({ where: { id: thread.id }, data: { mentorReadAt: new Date(), mentorId: thread.mentorId ?? user.id } });
      return ok({ ...thread, mentorId: thread.mentorId ?? user.id });
    }
    if (method === "POST" && second && third === "messages") {
      const input = await parseBody(req, z.object({ content: z.string().min(1).max(8000) }));
      const thread = await prisma.doubtThread.findUnique({ where: { id: second } });
      if (!thread) throw notFound("Thread not found.");
      if (!(await canAccessStudent(user, thread.studentId))) throw forbidden("You are not assigned to this student.");
      if (thread.status === "CLOSED") throw conflict("This thread is closed.");
      const now = new Date();
      const [message] = await prisma.$transaction([
        prisma.doubtMessage.create({ data: { threadId: thread.id, role: "mentor", authorId: user.id, content: input.content } }),
        prisma.doubtThread.update({
          where: { id: thread.id },
          data: { status: "ANSWERED", mentorId: thread.mentorId ?? user.id, lastMessageAt: now, mentorReadAt: now, studentReadAt: null },
        }),
      ]);
      return ok(message, 201);
    }
    if (method === "POST" && second && third === "close") {
      const thread = await prisma.doubtThread.findUnique({ where: { id: second } });
      if (!thread) throw notFound("Thread not found.");
      if (!(await canAccessStudent(user, thread.studentId))) throw forbidden("You are not assigned to this student.");
      await prisma.doubtThread.update({ where: { id: thread.id }, data: { status: "CLOSED" } });
      return ok({ closed: true });
    }
  }
  if (head === "appeals") {
    const reviewSchema = z.object({ decision: z.enum(["APPROVED", "REJECTED"]), note: z.string().max(2000).optional() });
    const reviewAppeal = async (appealId: string, input: z.infer<typeof reviewSchema>) => {
      const appeal = await prisma.attendanceAppeal.findUnique({
        where: { id: appealId },
        include: { attendance: { include: { session: { select: { mentorId: true, title: true } } } } },
      });
      if (!appeal) throw notFound("Appeal not found.");
      if (!isManager && appeal.attendance.session.mentorId !== user.id) throw forbidden("That class is not yours.");
      if (appeal.status !== "PENDING") throw conflict("This appeal has already been reviewed.");
      const result = await prisma.$transaction(async (tx) => {
        const updated = await tx.attendanceAppeal.update({
          where: { id: appeal.id },
          data: { status: input.decision, reviewedById: user.id, reviewerNote: input.note ?? null, reviewedAt: new Date() },
        });
        if (input.decision === "APPROVED") {
          await tx.attendanceCorrection.create({
            data: {
              attendanceId: appeal.attendanceId, changedById: user.id,
              previousStatus: appeal.attendance.status, newStatus: appeal.requestedStatus,
              reason: `Appeal approved: ${appeal.reason}`.slice(0, 2000),
            },
          });
          await tx.attendanceRecord.update({ where: { id: appeal.attendanceId }, data: { status: appeal.requestedStatus } });
        }
        return updated;
      });
      await notify({
        userId: appeal.studentId, type: NOTIFICATION_TYPES.appeal,
        title: `Attendance appeal ${input.decision.toLowerCase()}`,
        body: `${appeal.attendance.session.title}: ${input.decision === "APPROVED" ? `marked ${appeal.requestedStatus}` : "no change"}.`,
        href: "/portal/student/attendance/appeals",
      });
      await audit(prisma, {
        actor: user, action: "attendance.appeal.review", entityType: "AttendanceAppeal", entityId: appeal.id,
        subjectUserId: appeal.studentId, after: { status: input.decision }, request: req,
      });
      return result;
    };
    if (method === "GET" && path.length === 1) {
      const rows = await prisma.attendanceAppeal.findMany({
        where: isManager ? {} : { attendance: { session: { mentorId: user.id } } },
        include: {
          student: { select: { id: true, firstName: true, lastName: true, email: true } },
          attendance: { include: { session: { include: { course: { select: { id: true, title: true, code: true } } } } } },
          reviewedBy: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: [{ status: "asc" }, { createdAt: "desc" }], take: 100,
      });
      return ok(rows.map((a) => ({
        id: a.id, status: a.status, reason: a.reason, requestedStatus: a.requestedStatus,
        createdAt: a.createdAt, reviewedAt: a.reviewedAt, reviewerNote: a.reviewerNote,
        student: a.student, reviewer: a.reviewedBy,
        session: { id: a.attendance.session.id, title: a.attendance.session.title, startsAt: a.attendance.session.startsAt },
        course: a.attendance.session.course, currentStatus: a.attendance.status,
      })));
    }
    if (method === "POST" && second && third === "review") {
      return ok(await reviewAppeal(second, await parseBody(req, reviewSchema)));
    }
    if (method === "POST" && second === "review" && path.length === 2) {
      const input = await parseBody(req, reviewSchema.extend({ appealId: z.string().min(1) }));
      return ok(await reviewAppeal(input.appealId, input));
    }
  }
  if (head === "leave") {
    if (method === "GET" && path.length === 1) {
      await requireSession();
      return ok(await prisma.leaveRequest.findMany({
        where: isManager ? {} : { mentorId: user.id },
        include: { mentor: { select: { id: true, firstName: true, lastName: true } } }, orderBy: { createdAt: "desc" }, take: 100,
      }));
    }
    if (method === "POST" && path.length === 1) {
      await requirePermission("availability.manage");
      const input = await parseBody(req, leaveSchema);
      if (input.endDate < input.startDate) throw badRequest("The end date must be on or after the start date.");
      return ok(await prisma.leaveRequest.create({ data: { ...input, mentorId: user.id } }), 201);
    }
    if (method === "POST" && second && third === "review") {
      const { user: reviewer } = await requirePermission("leave.approve");
      const input = await parseBody(req, z.object({ decision: z.enum(["APPROVED", "REJECTED"]), note: z.string().max(2000).optional() }));
      const leave = await prisma.leaveRequest.findUnique({ where: { id: second } });
      if (!leave) throw notFound("Leave request not found.");
      if (leave.status !== "PENDING") throw conflict("This request has already been reviewed.");
      const updated = await prisma.leaveRequest.update({
        where: { id: leave.id }, data: { status: input.decision, reviewedById: reviewer.id, reviewNote: input.note ?? null, reviewedAt: new Date() },
      });
      await audit(prisma, { actor: reviewer, action: "leave.review", entityType: "LeaveRequest", entityId: leave.id, subjectUserId: leave.mentorId, after: { status: input.decision }, request: req });
      return ok(updated);
    }
    if (method === "POST" && second && third === "cancel") {
      await prisma.leaveRequest.updateMany({ where: { id: second, mentorId: user.id, status: "PENDING" }, data: { status: "CANCELLED" } });
      return ok({ cancelled: true });
    }
  }

  if (method === "GET" && head === "feedback" && path.length === 1) {
    await requireSession();
    return ok(await prisma.teachingFeedback.findMany({
      where: { mentorId: user.id },
      include: { student: { select: { id: true, firstName: true, lastName: true } }, },
      orderBy: { createdAt: "desc" }, take: 100,
    }));
  }
  if (method === "POST" && head === "feedback" && path.length === 1) {
    const { user: author } = await requirePermission("feedback.manage");
    const input = await parseBody(req, feedbackSchema);
    if (!(await canAccessStudent(author, input.studentId))) throw forbidden("You are not assigned to this student.");
    let sessionCourseId: string | null = null;
    if (input.sessionId) {
      const session = await prisma.classSession.findUnique({
        where: { id: input.sessionId },
        select: { id: true, mentorId: true, batchId: true, courseId: true },
      });
      if (!session) throw notFound("Class session not found.");
      if (!isManager && session.mentorId !== author.id) throw forbidden("This class is not yours.");
      const enrolled = await prisma.enrollment.findFirst({
        where: { batchId: session.batchId, studentId: input.studentId, status: { in: ["ACTIVE", "APPROVED", "COMPLETED"] } },
        select: { id: true },
      });
      if (!enrolled) throw badRequest("That student is not on this class roster.");
      sessionCourseId = session.courseId;
    }
    const feedback = await prisma.$transaction(async (tx) => {
      const row = await tx.feedback.create({
        data: { authorId: author.id, studentId: input.studentId, courseId: input.courseId ?? sessionCourseId ?? null, category: input.category, message: input.message, sessionId: input.sessionId ?? null },
      });
      await tx.timelineEvent.create({ data: { studentId: input.studentId, type: "FEEDBACK", title: `New feedback: ${input.category.toLowerCase()}`, description: input.message.slice(0, 300) } });
      return row;
    });
    return ok(feedback, 201);
  }

  if (head === "assignments") {
    if (method === "GET" && path.length === 1) {
      const courseIds = isManager ? [] : await mentorCourseIds(user.id);
      const rows = await prisma.assignment.findMany({
        where: isManager ? { course: { divisionId: { in: user.divisionIds } } } : { courseId: { in: courseIds } },
        include: {
          course: { select: { id: true, title: true, code: true } },
          _count: { select: { submissions: true } },
        },
        orderBy: { dueAt: "desc" },
        take: 100,
      });
      return ok(rows);
    }

    if (method === "POST" && path.length === 1) {
      const input = await parseBody(req, mentorAssignmentSchema);
      if (!isManager) await assertMentorCourse(user.id, input.courseId);
      const course = await prisma.course.findFirst({
        where: { id: input.courseId, ...(isManager ? { divisionId: { in: user.divisionIds } } : {}) },
        select: { id: true, title: true },
      });
      if (!course) throw notFound("Course not found.");
      if (input.moduleId) {
        const moduleRow = await prisma.courseModule.findFirst({ where: { id: input.moduleId, courseId: input.courseId }, select: { id: true } });
        if (!moduleRow) throw badRequest("That module does not belong to this course.");
      }
      if (Number.isNaN(input.dueAt.getTime())) throw badRequest("Pick a due date.");
      const created = await prisma.assignment.create({
        data: {
          courseId: input.courseId,
          moduleId: input.moduleId || null,
          title: input.title,
          description: input.description,
          type: input.type,
          maxScore: input.maxScore,
          availableFrom: input.availableFrom ?? null,
          dueAt: input.dueAt,
          allowLate: input.allowLate,
          latePenaltyPct: input.latePenaltyPct,
          createdById: user.id,
        },
        include: { course: { select: { id: true, title: true, code: true } }, _count: { select: { submissions: true } } },
      });
      await audit(prisma, {
        actor: user,
        action: "assignment.created",
        entityType: "assignment",
        entityId: created.id,
        after: sanitizeSnapshot({ title: created.title, courseId: created.courseId, dueAt: created.dueAt }),
        request: auditRequest(clientInfo(req)),
      }).catch(() => undefined);
      const enrolled = await prisma.enrollment.findMany({
        where: { batch: { courseId: input.courseId }, status: "ACTIVE" },
        select: { studentId: true },
      });
      const unique = [...new Set(enrolled.map((e) => e.studentId))];
      if (unique.length > 0) {
        await prisma.notification.createMany({
          data: unique.map((studentId) => ({
            userId: studentId,
            type: "ASSIGNMENT",
            title: `New assignment: ${created.title}`,
            body: `${course.title} · due ${created.dueAt.toDateString()}`,
            href: "/portal/student/assignments",
          })),
        }).catch(() => undefined);
      }
      return ok(created, 201);
    }

    if (method === "DELETE" && second) {
      const assignment = await prisma.assignment.findUnique({
        where: { id: second },
        include: { _count: { select: { submissions: true } } },
      });
      if (!assignment) throw notFound("Assignment not found.");
      if (!isManager) await assertMentorCourse(user.id, assignment.courseId);
      if (assignment._count.submissions > 0) {
        throw conflict("Students already submitted this assignment, so it cannot be deleted.");
      }
      await prisma.assignment.delete({ where: { id: second } });
      return ok({ id: second, deleted: true });
    }

    throw badRequest("Unsupported assignment request.");
  }

  if (method === "GET" && head === "courses" && path.length === 1) {
    const courseIds = isManager ? [] : await mentorCourseIds(user.id);
    const courses = await prisma.course.findMany({
      where: isManager ? { divisionId: { in: user.divisionIds } } : { id: { in: courseIds } },
      include: {
        division: { select: { code: true, name: true } },
        _count: { select: { modules: true, enrollments: true, batches: true } },
      },
      orderBy: { title: "asc" },
    });
    return ok(courses);
  }

  if (method === "GET" && head === "batches" && path.length === 1) {
    const batches = await prisma.batch.findMany({
      where: isManager ? { divisionId: { in: user.divisionIds } } : { mentors: { some: { mentorId: user.id } } },
      include: {
        course: { select: { id: true, title: true, code: true } },
        division: { select: { code: true, name: true } },
        _count: { select: { enrollments: true, sessions: true } },
      },
      orderBy: { startDate: "desc" },
    });
    return ok(batches);
  }

  if (method === "GET" && head === "schedule" && path.length === 1) {
    const from = new Date();
    from.setHours(0, 0, 0, 0);
    const sessions = await prisma.classSession.findMany({
      where: { mentorId: user.id, startsAt: { gte: from }, status: { not: "CANCELLED" } },
      include: {
        batch: { select: { id: true, name: true, code: true } },
        course: { select: { id: true, title: true, code: true } },
      },
      orderBy: { startsAt: "asc" },
      take: 100,
    });
    return ok(sessions);
  }

  if (method === "GET" && head === "attendance" && path.length === 1) {
    await requirePermission("attendance.view");
    const sessions = await prisma.classSession.findMany({
      where: { mentorId: user.id },
      include: {
        batch: { select: { id: true, name: true } },
        course: { select: { id: true, title: true, code: true } },
        _count: { select: { attendance: true, presence: true } },
      },
      orderBy: { startsAt: "desc" },
      take: 60,
    });
    return ok(sessions);
  }

  if (method === "GET" && head === "attendance" && second) {
    await requirePermission("attendance.view");
    const session = await prisma.classSession.findUnique({
      where: { id: second },
      include: {
        batch: { select: { id: true, name: true, code: true } },
        course: { select: { id: true, title: true, code: true } },
      },
    });
    if (!session) throw notFound("Class session not found.");
    if (!isManager && session.mentorId !== user.id) throw forbidden("This class is not yours.");
    const [enrollments, records, notes] = await Promise.all([
      prisma.enrollment.findMany({
        where: { batchId: session.batchId, status: { in: ["ACTIVE", "APPROVED", "COMPLETED"] } },
        include: { student: { select: { id: true, firstName: true, lastName: true, email: true } } },
        orderBy: [{ student: { firstName: "asc" } }, { student: { lastName: "asc" } }],
      }),
      prisma.attendanceRecord.findMany({ where: { sessionId: session.id } }),
      prisma.feedback.findMany({
        where: { sessionId: session.id },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true, category: true, message: true, createdAt: true,
          student: { select: { id: true, firstName: true, lastName: true } },
          author: { select: { id: true, firstName: true, lastName: true } },
        },
      }),
    ]);
    const byStudent = new Map(records.map((r) => [r.studentId, r]));
    return ok({
      session,
      roster: enrollments.map((e) => ({
        student: e.student,
        enrollmentId: e.id,
        record: byStudent.get(e.student.id) ?? null,
      })),
      notes,
    });
  }

  if (method === "GET" && head === "library" && path.length === 1) {
    const courseIds = isManager ? [] : await mentorCourseIds(user.id);
    const resources = await prisma.resource.findMany({
      where: isManager
        ? { divisionId: { in: user.divisionIds } }
        : { OR: [{ courseId: { in: courseIds } }, { ownerId: user.id }] },
      include: {
        course: { select: { id: true, title: true, code: true } },
        module: { select: { id: true, title: true } },
        fileAsset: { select: { id: true, fileName: true, mimeType: true, sizeBytes: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return ok(resources);
  }

  if (method === "GET" && head === "analytics" && path.length === 1) {
    await requirePermission("progress.view");
    const batches = await prisma.batch.findMany({
      where: isManager ? { divisionId: { in: user.divisionIds } } : { mentors: { some: { mentorId: user.id } } },
      include: {
        course: { select: { id: true, title: true, code: true } },
        enrollments: { select: { studentId: true, progressPct: true } },
      },
      orderBy: { startDate: "desc" },
    });
    const studentIds = [...new Set(batches.flatMap((b) => b.enrollments.map((e) => e.studentId)))];
    const [attendance, graded, alerts] = await Promise.all([
      prisma.attendanceRecord.groupBy({
        by: ["studentId"],
        where: { studentId: { in: studentIds } },
        _avg: { attendanceRatio: true },
      }),
      prisma.submission.groupBy({
        by: ["studentId"],
        where: { studentId: { in: studentIds }, score: { not: null } },
        _avg: { score: true },
      }),
      prisma.interventionAlert.groupBy({
        by: ["studentId"],
        where: { studentId: { in: studentIds }, status: { in: ["OPEN", "UNDER_REVIEW"] } },
        _count: { _all: true },
      }),
    ]);
    const attendanceBy = new Map(attendance.map((r) => [r.studentId, Number(r._avg.attendanceRatio ?? 0)]));
    const scoreBy = new Map(graded.map((r) => [r.studentId, Number(r._avg.score ?? 0)]));
    const alertsBy = new Map(alerts.map((r) => [r.studentId, r._count._all]));
    return ok(
      batches.map((b) => {
        const ids = b.enrollments.map((e) => e.studentId);
        const avg = (values: number[]) => (values.length ? values.reduce((a, v) => a + v, 0) / values.length : null);
        return {
          id: b.id, name: b.name, code: b.code, status: b.status,
          course: b.course,
          students: ids.length,
          attendanceRate: avg(ids.map((sid) => attendanceBy.get(sid) ?? 0)),
          averageScore: avg(ids.flatMap((sid) => (scoreBy.has(sid) ? [scoreBy.get(sid)!] : []))),
          progressPct: avg(b.enrollments.map((e) => Number(e.progressPct))),
          openAlerts: ids.reduce((sum, sid) => sum + (alertsBy.get(sid) ?? 0), 0),
        };
      }),
    );
  }

  throw notFound("Unknown mentor endpoint.");
}
