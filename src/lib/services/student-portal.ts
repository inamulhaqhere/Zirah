// Student portal API: every query is scoped to the signed-in student. Deny by default.
import { z } from "zod";
import type { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import type { SessionUser } from "@/lib/auth/session";
import { requireRole } from "@/lib/rbac/guard";
import { ok, notFound, badRequest, conflict, forbidden, parseBody, ApiError as Err } from "@/lib/api/handler";
import { courseThumbnailUrl } from "@/lib/services/course-images";
import { listPaymentAccounts } from "@/lib/services/payment-accounts";
import { sendEnrollmentEmail } from "@/lib/email/messages";
import { NOTIFICATION_TYPES, notify } from "./notifications";
import { checkoutStatus, startCheckout } from "./checkout";

const LIVE = ["APPROVED", "ACTIVE", "COMPLETED"] as const;
const COURSE_SELECT = {
  id: true, title: true, code: true, slug: true, level: true, language: true, description: true,
  durationWeeks: true, thumbnailKey: true, shortDescription: true,
  division: { select: { code: true } },
} satisfies Prisma.CourseSelect;

type CourseRow = Prisma.CourseGetPayload<{ select: typeof COURSE_SELECT }>;

export function courseOut(c: CourseRow | null | undefined) {
  if (!c) return null;
  const { thumbnailKey, division, ...rest } = c;
  return { ...rest, divisionCode: division?.code ?? null, thumbnailUrl: courseThumbnailUrl(c.slug, thumbnailKey) };
}

export const userRef = { id: true, firstName: true, lastName: true } satisfies Prisma.UserSelect;
export const batchRef = { id: true, name: true, code: true } satisfies Prisma.BatchSelect;

const ENROLL_INCLUDE = { course: { select: COURSE_SELECT }, batch: { select: batchRef } } satisfies Prisma.EnrollmentInclude;

type EnrollRow = Prisma.EnrollmentGetPayload<{ include: typeof ENROLL_INCLUDE }>;

const PAYMENT_COURSE_SELECT = {
  id: true, title: true, code: true, slug: true, thumbnailKey: true, price: true, currency: true,
} satisfies Prisma.CourseSelect;

type PaymentRow = Prisma.EnrollmentGetPayload<{
  include: {
    course: { select: typeof PAYMENT_COURSE_SELECT };
    payments: { include: { receipt: { select: { id: true; fileName: true } } } };
  };
}>;

export function paymentOut(p: Prisma.PaymentRecordGetPayload<object> & { receipt?: { id: string; fileName: string } | null }) {
  return {
    id: p.id, amount: Number(p.amount), currency: p.currency, provider: p.provider, status: p.status,
    reference: p.providerReference, notes: p.notes, verifiedAt: p.verifiedAt, createdAt: p.createdAt,
    paymentAccountId: p.paymentAccountId,
    receipt: p.receipt ? { id: p.receipt.id, fileName: p.receipt.fileName } : null,
  };
}

function paymentRowOut(e: PaymentRow) {
  const amountDue = Number(e.course.price);
  const amountPaid = e.payments.filter((p) => p.status === "VERIFIED").reduce((sum, p) => sum + Number(p.amount), 0);
  return {
    id: e.id, status: e.status, paymentStatus: e.paymentStatus, enrolledAt: e.enrolledAt,
    course: {
      id: e.course.id, title: e.course.title, code: e.course.code, slug: e.course.slug,
      thumbnailUrl: courseThumbnailUrl(e.course.slug, e.course.thumbnailKey),
    },
    amountDue, amountPaid, balance: Math.max(0, amountDue - amountPaid),
    payments: e.payments.map(paymentOut),
  };
}
export function enrollmentOut(e: EnrollRow) {
  return {
    id: e.id, studentId: e.studentId, courseId: e.courseId, batchId: e.batchId, status: e.status,
    paymentStatus: e.paymentStatus, progressPct: e.progressPct, finalGrade: e.finalGrade, type: e.type,
    enrolledAt: e.enrolledAt, completedAt: e.completedAt,
    course: courseOut(e.course), batch: e.batch,
  };
}

async function myEnrollment(studentId: string, courseId: string): Promise<EnrollRow> {
  const e = await prisma.enrollment.findFirst({
    where: { studentId, courseId, status: { in: [...LIVE] } },
    include: ENROLL_INCLUDE,
  });
  if (!e) throw notFound("You do not have an active enrollment in this course.");
  return e;
}

async function myCourseIds(studentId: string): Promise<string[]> {
  const rows = await prisma.enrollment.findMany({ where: { studentId, status: { in: [...LIVE] } }, select: { courseId: true } });
  return rows.map((r) => r.courseId);
}

async function assertOwnFile(studentId: string, fileAssetId: string | undefined) {
  if (!fileAssetId) return;
  const file = await prisma.fileAsset.findFirst({ where: { id: fileAssetId, ownerId: studentId }, select: { id: true } });
  if (!file) throw badRequest("The attached file does not belong to your account.");
}

/** Questions sent to students never include grading keys. */
export function publicQuestions(questions: Prisma.JsonValue) {
  if (!Array.isArray(questions)) return [];
  return questions.map((raw) => {
    if (!raw || typeof raw !== "object") return raw;
    const { correctAnswer, answer, explanation, ...rest } = raw as Record<string, unknown>;
    void correctAnswer; void answer; void explanation;
    return rest;
  });
}

const sessionInclude = {
  course: { select: COURSE_SELECT },
  batch: { select: batchRef },
  mentor: { select: userRef },
} satisfies Prisma.ClassSessionInclude;

function sessionOut(s: Prisma.ClassSessionGetPayload<{ include: typeof sessionInclude }>) {
  return { ...s, course: courseOut(s.course) };
}

async function scheduleFor(studentId: string, upcomingOnly = false) {
  const enrollments = await prisma.enrollment.findMany({
    where: { studentId, status: { in: [...LIVE] }, batchId: { not: null } },
    select: { batchId: true },
  });
  const batchIds = enrollments.map((e) => e.batchId as string);
  if (!batchIds.length) return [];
  const sessions = await prisma.classSession.findMany({
    where: {
      batchId: { in: batchIds },
      status: { not: "CANCELLED" },
      ...(upcomingOnly ? { endsAt: { gte: new Date() } } : { startsAt: { gte: new Date(Date.now() - 45 * 86400_000) } }),
    },
    include: sessionInclude,
    orderBy: { startsAt: "asc" },
    take: upcomingOnly ? 10 : 200,
  });
  return sessions.map(sessionOut);
}

async function courseDetail(studentId: string, courseId: string) {
  const enrollment = await myEnrollment(studentId, courseId);
  const [modules, assignments, quizzes, labs, milestones, feedback] = await Promise.all([
    prisma.courseModule.findMany({
      where: { courseId },
      include: { lessons: { where: { isPublished: true }, orderBy: { order: "asc" } } },
      orderBy: { order: "asc" },
    }),
    prisma.assignment.findMany({
      where: { courseId },
      include: { submissions: { where: { studentId } } },
      orderBy: { dueAt: "asc" },
    }),
    prisma.quiz.findMany({
      where: { courseId },
      include: { attempts: { where: { studentId }, orderBy: { attemptNo: "asc" } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.lab.findMany({
      where: { courseId },
      include: { completions: { where: { studentId } } },
      orderBy: { order: "asc" },
    }),
    prisma.milestone.findMany({
      where: { courseId },
      include: { progress: { where: { studentId } } },
      orderBy: { order: "asc" },
    }),
    prisma.feedback.findMany({
      where: { studentId, courseId },
      include: { author: { select: userRef } },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  return {
    ...courseOut(enrollment.course),
    description: enrollment.course.description,
    course: { ...courseOut(enrollment.course), description: enrollment.course.description },
    enrollment: enrollmentOut(enrollment),
    modules,
    assignments: assignments.map((a) => ({ ...a, course: courseOut(enrollment.course), submission: a.submissions[0] ?? null, submissions: undefined })),
    quizzes: quizzes.map((q) => ({
      ...q, questions: publicQuestions(q.questions), course: courseOut(enrollment.course),
      attempts: q.attempts.map(({ answers, ...attempt }) => { void answers; return attempt; }),
    })),
    labs: labs.map((l) => ({ ...l, course: courseOut(enrollment.course), completion: l.completions[0] ?? null, completions: undefined })),
    milestones: milestones.map((m) => ({
      id: m.id, milestoneId: m.id, title: m.title, description: m.description, order: m.order,
      courseId, achieved: !!m.progress[0]?.achievedAt, achievedAt: m.progress[0]?.achievedAt ?? null,
    })),
    feedback,
  };
}

const submitSchema = z.object({
  text: z.string().max(20_000).optional(),
  url: z.string().url().max(2000).optional(),
  fileAssetId: z.string().max(64).optional(),
});
const answersSchema = z.object({ answers: z.record(z.string(), z.unknown()) });
const labSubmitSchema = z.object({ notes: z.string().max(10_000).optional(), fileAssetId: z.string().max(64).optional() });
const teachingSchema = z.object({
  mentorId: z.string().min(1),
  courseId: z.string().optional(),
  batchId: z.string().optional(),
  period: z.string().regex(/^\d{4}-\d{2}$/),
  ratings: z.record(z.string(), z.number().min(1).max(5)),
  comment: z.string().max(4000).optional(),
});
const enrollSchema = z.object({ courseId: z.string().min(1), languageEvidence: z.string().max(5000).optional() });
const paymentClaimSchema = z.object({
  amount: z.coerce.number().positive().max(10_000_000),
  reference: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(2000).optional(),
  receiptAssetId: z.string().max(64).optional(),
  paymentAccountId: z.string().max(64).optional(),
});
const heartbeatSchema = z.object({ sessionId: z.string().min(1) });
const doubtSchema = z.object({
  title: z.string().min(3).max(200),
  message: z.string().min(3).max(8000),
  courseId: z.string().max(64).optional(),
});
const doubtReplySchema = z.object({ content: z.string().min(1).max(8000) });
const officeHourNoteSchema = z.object({ note: z.string().max(1000).optional() });
const appealSchema = z.object({
  reason: z.string().min(10).max(2000),
  requestedStatus: z.enum(["PRESENT", "ABSENT", "EXCUSED", "LATE"]),
});

const MAX_HEARTBEAT_GAP = 45;

async function heartbeat(studentId: string, sessionId: string) {
  const session = await prisma.classSession.findUnique({ where: { id: sessionId }, include: { batch: { select: { id: true } } } });
  if (!session) throw notFound("Class session not found.");
  if (session.status !== "LIVE") throw conflict("Presence is only tracked while the class is live.");
  const enrolled = await prisma.enrollment.findFirst({
    where: { studentId, courseId: session.courseId, batchId: session.batchId, status: { in: [...LIVE] } },
    select: { id: true },
  });
  if (!enrolled) throw forbidden("You are not enrolled in this class.");
  const now = new Date();
  const presence = await prisma.$transaction(async (tx) => {
    const existing = await tx.classPresence.findUnique({ where: { sessionId_studentId: { sessionId, studentId } } });
    if (!existing) {
      return tx.classPresence.create({ data: { sessionId, studentId, joinedAt: now, lastHeartbeatAt: now, heartbeatCount: 1 } });
    }
    const delta = Math.floor((now.getTime() - existing.lastHeartbeatAt.getTime()) / 1000);
    // Credit only continuous, regularly confirmed presence; long gaps earn nothing.
    const credited = delta > 0 && delta <= MAX_HEARTBEAT_GAP * 4 ? Math.min(delta, MAX_HEARTBEAT_GAP) : 0;
    return tx.classPresence.update({
      where: { id: existing.id },
      data: {
        lastHeartbeatAt: now,
        heartbeatCount: { increment: 1 },
        creditedSeconds: { increment: credited },
        verified: existing.creditedSeconds + credited >= 60,
      },
    });
  });
  return { sessionId, creditedSeconds: presence.creditedSeconds, heartbeatCount: presence.heartbeatCount, verified: presence.verified, serverTime: now };
}

export async function listStudentPayments(user: SessionUser) {
  const rows = await prisma.enrollment.findMany({
    where: { studentId: user.id, status: { notIn: ["WITHDRAWN", "REJECTED"] } },
    include: {
      course: { select: PAYMENT_COURSE_SELECT },
      payments: { orderBy: { createdAt: "desc" }, include: { receipt: { select: { id: true, fileName: true } } } },
    },
    orderBy: { enrolledAt: "desc" },
  });
  return rows.map(paymentRowOut);
}

/**
 * One payment record for its own student, with everything a printable receipt needs: the course,
 * the enrollment, the receiving account and the verification stamp.
 */
export async function paymentReceipt(user: SessionUser, paymentId: string) {
  const payment = await prisma.paymentRecord.findFirst({
    where: { id: paymentId, studentId: user.id },
    include: {
      enrollment: { select: { id: true, course: { select: { title: true, code: true } } } },
      student: { select: { firstName: true, lastName: true, email: true } },
    },
  });
  if (!payment) throw notFound("Payment not found.");
  const accounts = await listPaymentAccounts();
  const account = payment.paymentAccountId ? accounts.find((a) => a.id === payment.paymentAccountId) : undefined;
  return {
    id: payment.id,
    amount: Number(payment.amount),
    currency: payment.currency,
    status: payment.status,
    reference: payment.providerReference,
    notes: payment.notes,
    createdAt: payment.createdAt.toISOString(),
    verifiedAt: payment.verifiedAt?.toISOString() ?? null,
    course: payment.enrollment.course.title,
    courseCode: payment.enrollment.course.code,
    enrollmentReference: payment.enrollment.id.slice(-8).toUpperCase(),
    studentName: `${payment.student.firstName} ${payment.student.lastName}`.trim(),
    studentEmail: payment.student.email,
    accountLabel: account ? `${account.label} · ${account.bankName} · ${account.accountNumber}` : null,
  };
}

/**
 * Records a student's own bank-transfer claim against one of their enrollments.
 * Provider and status are fixed here: a student can never mark a payment verified.
 */
export async function submitPaymentClaim(
  user: SessionUser,
  enrollmentId: string,
  input: z.infer<typeof paymentClaimSchema>,
) {
  const enrollment = await prisma.enrollment.findFirst({
    where: { id: enrollmentId, studentId: user.id },
    include: { course: { select: { title: true, price: true, currency: true } } },
  });
  if (!enrollment) throw notFound("Enrollment not found.");
  if (enrollment.status === "WITHDRAWN" || enrollment.status === "REJECTED") throw conflict("This enrollment is closed.");
  const price = Number(enrollment.course.price);
  if (price <= 0) throw badRequest("This course has no payment due.");
  const settled = await prisma.paymentRecord.aggregate({
    where: { enrollmentId: enrollment.id, status: "VERIFIED" },
    _sum: { amount: true },
  });
  if (Number(settled._sum.amount ?? 0) >= price) throw conflict("This enrollment is already paid in full.");
  if (input.receiptAssetId) {
    const asset = await prisma.fileAsset.findFirst({
      where: { id: input.receiptAssetId, ownerId: user.id },
      select: { id: true },
    });
    if (!asset) throw badRequest("That receipt upload was not found. Upload it again.");
  }
  if (input.paymentAccountId) {
    const accounts = await listPaymentAccounts();
    if (!accounts.some((a) => a.id === input.paymentAccountId)) {
      throw badRequest("That account is not one of ours. Choose an account shown on this page.");
    }
  }
  // Enrolling on a paid course leaves a placeholder PENDING record (no receipt, no provider);
  // the student's claim fills that row so staff never see two claims for one transfer.
  const placeholder = await prisma.paymentRecord.findFirst({
    where: { enrollmentId: enrollment.id, status: "PENDING", provider: "NONE", receiptAssetId: null },
    orderBy: { createdAt: "asc" },
  });
  const claim = {
    amount: input.amount,
    currency: enrollment.course.currency,
    provider: "BANK_TRANSFER" as const,
    providerReference: input.reference || null,
    notes: input.notes || null,
    receiptAssetId: input.receiptAssetId ?? null,
    paymentAccountId: input.paymentAccountId || null,
  };
  const include = { receipt: { select: { id: true, fileName: true } } } as const;
  const payment = placeholder
    ? await prisma.paymentRecord.update({ where: { id: placeholder.id }, data: claim, include })
    : await prisma.paymentRecord.create({
        data: { ...claim, enrollmentId: enrollment.id, studentId: user.id, status: "PENDING" },
        include,
      });
  await prisma.enrollment.update({ where: { id: enrollment.id }, data: { paymentStatus: "AWAITING_PAYMENT" } });
  return { payment: paymentOut(payment), created: !placeholder };
}

/**
 * Everything the printable report card shows, computed from graded work only:
 * a course with nothing marked yet publishes no mark rather than a zero.
 */
async function reportCard(userId: string) {
  const enrollments = await prisma.enrollment.findMany({
    where: { studentId: userId, status: { in: [...LIVE] } },
    include: {
      course: { select: COURSE_SELECT },
      batch: { select: batchRef },
      division: { select: { id: true, name: true } },
    },
    orderBy: { enrolledAt: "asc" },
  });
  const courseIds = enrollments.map((e) => e.courseId);

  const [submissions, attempts, records, certificates] = await Promise.all([
    courseIds.length
      ? prisma.submission.findMany({
          where: { studentId: userId, score: { not: null }, assignment: { courseId: { in: courseIds } } },
          select: { score: true, assignment: { select: { courseId: true, maxScore: true } } },
        })
      : Promise.resolve([]),
    courseIds.length
      ? prisma.quizAttempt.findMany({
          where: { studentId: userId, score: { not: null }, quiz: { courseId: { in: courseIds } } },
          select: { score: true, maxScore: true, quiz: { select: { courseId: true } } },
        })
      : Promise.resolve([]),
    prisma.attendanceRecord.findMany({
      where: { studentId: userId },
      select: { presentSeconds: true, sessionSeconds: true, session: { select: { courseId: true } } },
    }),
    prisma.certificate.findMany({ where: { studentId: userId }, select: { courseId: true, status: true } }),
  ]);

  const byCourse = new Map<string, { earned: number; possible: number; graded: number }>();
  const add = (courseId: string, earned: number, possible: number) => {
    if (possible <= 0) return;
    const row = byCourse.get(courseId) ?? { earned: 0, possible: 0, graded: 0 };
    row.earned += earned;
    row.possible += possible;
    row.graded += 1;
    byCourse.set(courseId, row);
  };
  for (const s of submissions) {
    add(s.assignment.courseId, Number(s.score ?? 0), Number(s.assignment.maxScore));
  }
  for (const a of attempts) {
    add(a.quiz.courseId, Number(a.score ?? 0), Number(a.maxScore ?? 0));
  }

  const present = records.reduce((sum, r) => sum + r.presentSeconds, 0);
  const total = records.reduce((sum, r) => sum + r.sessionSeconds, 0);

  return {
    rows: enrollments.map((e) => {
      const mark = byCourse.get(e.courseId);
      const courseRecords = records.filter((r) => r.session.courseId === e.courseId);
      const courseTotal = courseRecords.reduce((sum, r) => sum + r.sessionSeconds, 0);
      const coursePresent = courseRecords.reduce((sum, r) => sum + r.presentSeconds, 0);
      return {
        course: courseOut(e.course),
        division: e.division?.name ?? null,
        status: e.status,
        progressPct: Number(e.progressPct),
        finalGrade: e.finalGrade === null ? null : Number(e.finalGrade),
        gradedCount: mark?.graded ?? 0,
        averagePct: mark && mark.possible > 0 ? mark.earned / mark.possible : null,
        attendanceRate: courseTotal > 0 ? coursePresent / courseTotal : null,
        certificate: certificates.some((c) => c.courseId === e.courseId && (c.status ?? "ACTIVE") === "ACTIVE"),
      };
    }),
    overall: {
      attendanceRate: total > 0 ? present / total : null,
      averagePct:
        [...byCourse.values()].reduce((sum, r) => sum + r.earned, 0) /
        Math.max(1, [...byCourse.values()].reduce((sum, r) => sum + r.possible, 0)),
      gradedCount: [...byCourse.values()].reduce((sum, r) => sum + r.graded, 0),
    },
  };
}

export async function studentDispatch(method: string, req: NextRequest, path: string[]): Promise<Response> {
  const { user } = await requireRole(["STUDENT"]);
  const [head, second, third] = path;

  if (method === "POST" && head === "payments" && second && third === "checkout" && path.length === 3) {
    return ok(await startCheckout(user, second));
  }
  if (method === "GET" && head === "checkout" && second && path.length === 2) {
    const view = await checkoutStatus(user, second);
    if (!view) throw notFound("Checkout not found.");
    return ok(view);
  }

  if (method === "GET" && head === "overview" && path.length === 1) {
    const [enrollments, attendance, upcomingSessions, alerts, courseIds] = await Promise.all([
      prisma.enrollment.findMany({ where: { studentId: user.id, status: { in: [...LIVE] } }, include: ENROLL_INCLUDE }),
      prisma.attendanceRecord.findMany({ where: { studentId: user.id }, select: { presentSeconds: true, sessionSeconds: true } }),
      scheduleFor(user.id, true),
      prisma.interventionAlert.findMany({
        where: { studentId: user.id, status: { in: ["OPEN", "UNDER_REVIEW"] } },
        include: { course: { select: COURSE_SELECT } }, orderBy: { createdAt: "desc" }, take: 10,
      }),
      myCourseIds(user.id),
    ]);
    const sessionSeconds = attendance.reduce((sum, a) => sum + a.sessionSeconds, 0);
    const presentSeconds = attendance.reduce((sum, a) => sum + a.presentSeconds, 0);
    const pendingAssignments = courseIds.length
      ? await prisma.assignment.count({
          where: { courseId: { in: courseIds }, dueAt: { gte: new Date() }, submissions: { none: { studentId: user.id } } },
        })
      : 0;
    const nextAssignment = courseIds.length
      ? await prisma.assignment.findFirst({
          where: { courseId: { in: courseIds }, dueAt: { gte: new Date() }, submissions: { none: { studentId: user.id } } },
          select: { id: true, title: true, dueAt: true, courseId: true, course: { select: COURSE_SELECT } },
          orderBy: { dueAt: "asc" },
        })
      : null;
    const milestones = await prisma.studentMilestone.findMany({
      where: { studentId: user.id }, include: { milestone: { include: { course: { select: COURSE_SELECT } } } },
      orderBy: { achievedAt: "desc" }, take: 10,
    });
    return ok({
      enrollments: enrollments.map(enrollmentOut),
      attendanceRate: sessionSeconds > 0 ? presentSeconds / sessionSeconds : null,
      pendingAssignments,
      nextAssignment: nextAssignment ? { ...nextAssignment, course: courseOut(nextAssignment.course) } : null,
      upcomingSessions,
      alerts: alerts.map((a) => ({ ...a, course: courseOut(a.course) })),
      milestones: milestones.map((m) => ({
        id: m.id, milestoneId: m.milestoneId, title: m.milestone.title, description: m.milestone.description,
        achievedAt: m.achievedAt, achieved: !!m.achievedAt, course: courseOut(m.milestone.course), courseId: m.milestone.courseId,
      })),
    });
  }

  if (method === "GET" && head === "report-card" && path.length === 1) {
    return ok(await reportCard(user.id));
  }

  if (method === "GET" && head === "courses" && path.length === 1) {
    const rows = await prisma.enrollment.findMany({ where: { studentId: user.id }, include: ENROLL_INCLUDE, orderBy: { createdAt: "desc" } });
    return ok(rows.map(enrollmentOut));
  }
  if (method === "GET" && head === "courses" && second && path.length === 2) {
    return ok(await courseDetail(user.id, second));
  }

  if (method === "GET" && head === "assignments" && path.length === 1) {
    const courseIds = await myCourseIds(user.id);
    if (!courseIds.length) return ok([]);
    const rows = await prisma.assignment.findMany({
      where: { courseId: { in: courseIds } },
      include: { course: { select: COURSE_SELECT }, submissions: { where: { studentId: user.id } } },
      orderBy: { dueAt: "asc" },
    });
    return ok(rows.map((a) => ({ ...a, course: courseOut(a.course), submission: a.submissions[0] ?? null, submissions: undefined })));
  }
  if (method === "POST" && head === "assignments" && second && third === "submit") {
    const input = await parseBody(req, submitSchema);
    if (!input.text?.trim() && !input.url && !input.fileAssetId) throw badRequest("Add text, a link or a file before submitting.");
    await assertOwnFile(user.id, input.fileAssetId);
    const assignment = await prisma.assignment.findUnique({ where: { id: second }, include: { course: { select: { id: true, title: true } } } });
    if (!assignment) throw notFound("Assignment not found.");
    await myEnrollment(user.id, assignment.courseId);
    const now = new Date();
    if (assignment.availableFrom && assignment.availableFrom > now) throw conflict("This assignment is not open yet.");
    const late = assignment.dueAt < now;
    if (late && !assignment.allowLate) throw conflict("The deadline has passed and late submissions are not accepted.");
    const existing = await prisma.submission.findUnique({ where: { assignmentId_studentId: { assignmentId: second, studentId: user.id } } });
    if (existing?.gradedAt) throw conflict("This submission has already been graded.");
    const submission = await prisma.submission.upsert({
      where: { assignmentId_studentId: { assignmentId: second, studentId: user.id } },
      create: {
        assignmentId: second, studentId: user.id, text: input.text ?? null, url: input.url ?? null,
        fileAssetId: input.fileAssetId ?? null, status: late ? "LATE" : "SUBMITTED",
      },
      update: {
        text: input.text ?? null, url: input.url ?? null, fileAssetId: input.fileAssetId ?? null,
        submittedAt: now, status: late ? "LATE" : "SUBMITTED", version: { increment: 1 },
      },
      include: { fileAsset: { select: { id: true, fileName: true, sizeBytes: true } } },
    });
    return ok({ ...submission, file: submission.fileAsset });
  }

  if (method === "POST" && head === "quizzes" && second && third === "attempts") {
    const quiz = await prisma.quiz.findUnique({ where: { id: second } });
    if (!quiz) throw notFound("Quiz not found.");
    await myEnrollment(user.id, quiz.courseId);
    return ok(await prisma.$transaction(async (tx) => {
      const attempts = await tx.quizAttempt.findMany({ where: { quizId: second, studentId: user.id }, orderBy: { attemptNo: "desc" } });
      const open = attempts.find((a) => a.status === "IN_PROGRESS");
      if (open) {
        const { answers, ...view } = open; void answers;
        if (quiz.timeLimitMinutes && Date.now() - open.startedAt.getTime() > quiz.timeLimitMinutes * 60_000) {
          throw conflict("The time limit of your previous attempt has elapsed. Submit it before starting again.");
        }
        return view;
      }
      if (attempts.length >= quiz.maxAttempts) throw conflict("You have used all available attempts for this quiz.");
      const created = await tx.quizAttempt.create({
        data: { quizId: second, studentId: user.id, attemptNo: (attempts[0]?.attemptNo ?? 0) + 1, answers: {} },
      });
      const { answers, ...view } = created; void answers;
      return view;
    }));
  }
  if (method === "POST" && head === "attempts" && second && third === "submit") {
    const { answers } = await parseBody(req, answersSchema);
    return ok(await prisma.$transaction(async (tx) => {
      const attempt = await tx.quizAttempt.findFirst({ where: { id: second, studentId: user.id }, include: { quiz: true } });
      if (!attempt) throw notFound("Quiz attempt not found.");
      if (attempt.status !== "IN_PROGRESS") throw conflict("This attempt has already been submitted.");
      if (attempt.quiz.timeLimitMinutes && Date.now() - attempt.startedAt.getTime() > attempt.quiz.timeLimitMinutes * 60_000 + 30_000) {
        throw conflict("The time limit for this attempt has elapsed.");
      }
      const questions = Array.isArray(attempt.quiz.questions) ? (attempt.quiz.questions as Record<string, unknown>[]) : [];
      let score = 0; let maxScore = 0; let needsReview = false;
      for (const q of questions) {
        const points = Number(q.points ?? 1) || 1;
        maxScore += points;
        if (q.type === "SHORT") { needsReview = true; continue; }
        const correct = q.correctAnswer ?? q.answer;
        const given = answers[String(q.id)];
        if (correct !== undefined && given !== undefined && String(given).trim().toLowerCase() === String(correct).trim().toLowerCase()) score += points;
      }
      const pct = maxScore > 0 ? (score / maxScore) * 100 : 0;
      const updated = await tx.quizAttempt.update({
        where: { id: attempt.id },
        data: {
          answers: answers as Prisma.InputJsonValue,
          score, maxScore, submittedAt: new Date(),
          status: needsReview ? "SUBMITTED" : "GRADED",
          passed: needsReview ? null : pct >= Number(attempt.quiz.passingScore),
          gradedAt: needsReview ? null : new Date(),
        },
      });
      if (!needsReview) {
        await tx.timelineEvent.create({
          data: {
            studentId: user.id, type: "QUIZ_RESULT", title: `${attempt.quiz.title}: ${pct.toFixed(0)}%`,
            description: updated.passed ? "Passed" : "Below the passing score",
          },
        });
      }
      const { answers: _a, ...view } = updated; void _a;
      return view;
    }));
  }

  if (method === "POST" && head === "labs" && second && (third === "start" || third === "submit")) {
    const lab = await prisma.lab.findUnique({ where: { id: second } });
    if (!lab) throw notFound("Lab not found.");
    await myEnrollment(user.id, lab.courseId);
    if (third === "start") {
      const completion = await prisma.labCompletion.upsert({
        where: { labId_studentId: { labId: second, studentId: user.id } },
        create: { labId: second, studentId: user.id },
        update: {},
      });
      return ok(completion);
    }
    const input = await parseBody(req, labSubmitSchema);
    await assertOwnFile(user.id, input.fileAssetId);
    const completion = await prisma.labCompletion.upsert({
      where: { labId_studentId: { labId: second, studentId: user.id } },
      create: { labId: second, studentId: user.id, status: "PENDING_REVIEW", notes: input.notes ?? null, fileAssetId: input.fileAssetId ?? null, completedAt: new Date() },
      update: { status: "PENDING_REVIEW", notes: input.notes ?? null, fileAssetId: input.fileAssetId ?? null, completedAt: new Date() },
    });
    return ok(completion);
  }

  if (method === "GET" && head === "attempts" && second && third === "review") {
    const attempt = await prisma.quizAttempt.findFirst({ where: { id: second, studentId: user.id }, include: { quiz: true } });
    if (!attempt) throw notFound("Quiz attempt not found.");
    if (attempt.status === "IN_PROGRESS") throw conflict("Finish the attempt before reviewing it.");
    const raw = Array.isArray(attempt.quiz.questions) ? (attempt.quiz.questions as Record<string, unknown>[]) : [];
    const given = attempt.answers && typeof attempt.answers === "object" && !Array.isArray(attempt.answers) ? (attempt.answers as Record<string, unknown>) : {};
    return ok({
      attempt: {
        id: attempt.id, attemptNo: attempt.attemptNo, status: attempt.status, score: attempt.score,
        maxScore: attempt.maxScore, passed: attempt.passed, submittedAt: attempt.submittedAt,
      },
      quiz: { id: attempt.quiz.id, title: attempt.quiz.title, passingScore: attempt.quiz.passingScore },
      questions: raw.map((q) => {
        const key = q.correctAnswer ?? q.answer;
        const mine = given[String(q.id)];
        const isShort = q.type === "SHORT";
        return {
          id: String(q.id ?? ""),
          prompt: String(q.prompt ?? ""),
          type: String(q.type ?? "MCQ"),
          options: Array.isArray(q.options) ? q.options.map(String) : [],
          points: Number(q.points ?? 1) || 1,
          givenAnswer: mine === undefined || mine === null ? null : String(mine),
          correctAnswer: isShort ? null : key === undefined || key === null ? null : String(key),
          correct: isShort ? null : key !== undefined && mine !== undefined && String(mine).trim().toLowerCase() === String(key).trim().toLowerCase(),
          explanation: typeof q.explanation === "string" ? q.explanation : null,
        };
      }),
    });
  }

  if (method === "GET" && head === "attendance" && path.length === 1) {
    const rows = await prisma.attendanceRecord.findMany({
      where: { studentId: user.id },
      include: { session: { include: sessionInclude } },
      orderBy: { createdAt: "desc" }, take: 300,
    });
    return ok(rows.map((r) => ({
      ...r, corrected: r.method === "MANUAL" || !!r.correctedById,
      session: sessionOut(r.session), course: courseOut(r.session.course),
      title: r.session.title, startsAt: r.session.startsAt,
    })));
  }
  if (method === "GET" && head === "schedule" && path.length === 1) return ok(await scheduleFor(user.id));

  if (method === "GET" && head === "timeline" && path.length === 1) {
    return ok(await prisma.timelineEvent.findMany({ where: { studentId: user.id }, orderBy: { occurredAt: "desc" }, take: 200 }));
  }
  if (method === "GET" && head === "feedback" && path.length === 1) {
    const rows = await prisma.feedback.findMany({
      where: { studentId: user.id },
      include: { author: { select: userRef }, course: { select: COURSE_SELECT } },
      orderBy: { createdAt: "desc" }, take: 100,
    });
    return ok(rows.map((f) => ({ ...f, course: courseOut(f.course) })));
  }
  if (method === "POST" && head === "feedback" && second === "teaching") {
    const input = await parseBody(req, teachingSchema);
    const taught = await prisma.classSession.findFirst({
      where: { mentorId: input.mentorId, batch: { enrollments: { some: { studentId: user.id, status: { in: [...LIVE] } } } } },
      select: { id: true, batchId: true, courseId: true },
    });
    if (!taught) throw forbidden("You can only rate mentors who teach your classes.");
    const existing = await prisma.teachingFeedback.findFirst({
      where: { mentorId: input.mentorId, studentId: user.id, batchId: input.batchId ?? taught.batchId, period: input.period },
    });
    const saved = existing
      ? await prisma.teachingFeedback.update({
          where: { id: existing.id },
          data: { ratings: input.ratings as Prisma.InputJsonValue, comment: input.comment ?? null, courseId: input.courseId ?? taught.courseId },
        })
      : await prisma.teachingFeedback.create({
          data: {
            mentorId: input.mentorId, studentId: user.id, batchId: input.batchId ?? taught.batchId,
            courseId: input.courseId ?? taught.courseId, period: input.period,
            ratings: input.ratings as Prisma.InputJsonValue, comment: input.comment ?? null,
          },
        });
    return ok(saved);
  }
  if (method === "GET" && head === "alerts" && path.length === 1) {
    const rows = await prisma.interventionAlert.findMany({
      where: { studentId: user.id },
      include: { course: { select: COURSE_SELECT } },
      orderBy: { createdAt: "desc" }, take: 100,
    });
    return ok(rows.map((a) => ({ ...a, course: courseOut(a.course) })));
  }
  if (method === "GET" && head === "certificates" && path.length === 1) {
    return ok(await prisma.certificate.findMany({ where: { studentId: user.id }, orderBy: { issueDate: "desc" } }));
  }

  if (method === "GET" && head === "discover" && path.length === 1) {
    const courses = await prisma.course.findMany({
      where: { status: "PUBLISHED" },
      select: { ...COURSE_SELECT, price: true, currency: true, languageRequirement: true, crossDivisionEligible: true, divisionId: true },
      orderBy: { title: "asc" },
    });
    const [enrollments, requests] = await Promise.all([
      prisma.enrollment.findMany({ where: { studentId: user.id }, select: { courseId: true, status: true } }),
      prisma.crossDivisionRequest.findMany({ where: { studentId: user.id }, orderBy: { createdAt: "desc" } }),
    ]);
    return ok(courses.map((c) => {
      const { divisionId, ...rest } = c;
      const sameDivision = !!user.divisionId && divisionId === user.divisionId;
      const enrollment = enrollments.find((e) => e.courseId === c.id);
      const request = requests.find((r) => r.courseId === c.id);
      return {
        ...courseOut(rest as unknown as CourseRow), price: c.price, currency: c.currency,
        languageRequirement: c.languageRequirement, crossDivisionEligible: c.crossDivisionEligible,
        eligible: sameDivision || c.crossDivisionEligible,
        sameDivision,
        reason: enrollment ? `Enrollment ${enrollment.status.toLowerCase().replace(/_/g, " ")}`
          : sameDivision ? null
          : c.crossDivisionEligible ? "Cross-division enrollment needs language evidence and academic approval."
          : "This course is not open to cross-division enrollment.",
        enrollmentStatus: enrollment?.status ?? null,
        existingRequest: request ?? null,
      };
    }));
  }
  if (method === "POST" && head === "enroll" && path.length === 1) {
    const input = await parseBody(req, enrollSchema);
    const course = await prisma.course.findUnique({ where: { id: input.courseId }, include: { division: true } });
    if (!course || course.status !== "PUBLISHED") throw notFound("This course is not open for enrollment.");
    const existing = await prisma.enrollment.findUnique({ where: { studentId_courseId: { studentId: user.id, courseId: course.id } } });
    if (existing) throw conflict("You already have an enrollment for this course.");
    const sameDivision = !!user.divisionId && course.divisionId === user.divisionId;
    if (!sameDivision) {
      if (!course.crossDivisionEligible) throw forbidden("This course does not accept cross-division enrollment.");
      if (!input.languageEvidence || input.languageEvidence.trim().length < 20) {
        throw new Err(422, "language_evidence_required", "Describe your language readiness (at least 20 characters) so the academic team can review your request.");
      }
      if (!user.divisionId) throw forbidden("Your account has no home division. Contact the academic team.");
      const request = await prisma.crossDivisionRequest.create({
        data: {
          studentId: user.id, courseId: course.id, fromDivisionId: user.divisionId, toDivisionId: course.divisionId,
          languageEvidence: input.languageEvidence.trim(),
        },
      });
      return ok({ request, status: "PENDING_REVIEW" }, 201);
    }
    const paid = Number(course.price) > 0;
    const enrollment = await prisma.$transaction(async (tx) => {
      const created = await tx.enrollment.create({
        data: {
          studentId: user.id, courseId: course.id, divisionId: course.divisionId,
          status: paid ? "PAYMENT_PENDING" : "ACTIVE",
          paymentStatus: paid ? "AWAITING_PAYMENT" : "NOT_REQUIRED",
          approvedAt: paid ? null : new Date(),
        },
        include: ENROLL_INCLUDE,
      });
      if (paid) {
        await tx.paymentRecord.create({
          data: { enrollmentId: created.id, studentId: user.id, amount: course.price, currency: course.currency, status: "PENDING" },
        });
      }
      await tx.timelineEvent.create({
        data: {
          studentId: user.id, enrollmentId: created.id, type: "ENROLLMENT",
          title: `Enrolled in ${course.title}`,
          description: paid ? "Awaiting manual payment confirmation by the academic team." : "Your enrollment is active.",
        },
      });
      await tx.notification.create({
        data: {
          userId: user.id,
          type: paid ? NOTIFICATION_TYPES.payment : NOTIFICATION_TYPES.enrollment,
          title: paid ? "Payment due" : "Enrollment active",
          body: paid
            ? `Your enrollment in ${course.title} is saved. Submit the payment to activate it.`
            : `You are enrolled in ${course.title}. Open My Courses to start.`,
          href: paid ? "/portal/student/payments" : "/portal/student/courses",
        },
      });
      return created;
    });
    await sendEnrollmentEmail({
      to: user.email,
      firstName: user.firstName,
      courseTitle: course.title,
      paid,
      amount: paid ? `${course.currency} ${Number(course.price).toFixed(2)}` : undefined,
    });
    return ok(enrollmentOut(enrollment), 201);
  }

  if (method === "GET" && head === "payments" && path.length === 1) {
    return ok(await listStudentPayments(user));
  }

  if (method === "POST" && head === "payments" && second && path.length === 2) {
    const input = await parseBody(req, paymentClaimSchema);
    const { payment, created } = await submitPaymentClaim(user, second, input);
    return ok(payment, created ? 201 : 200);
  }

  if (head === "doubts") {
    if (method === "GET" && path.length === 1) {
      const rows = await prisma.doubtThread.findMany({
        where: { studentId: user.id },
        include: {
          course: { select: { id: true, title: true, code: true } },
          mentor: { select: userRef },
          messages: { orderBy: { createdAt: "desc" }, take: 1 },
          _count: { select: { messages: true } },
        },
        orderBy: { lastMessageAt: "desc" }, take: 60,
      });
      return ok(rows.map((t) => ({
        id: t.id, title: t.title, status: t.status, createdAt: t.createdAt, lastMessageAt: t.lastMessageAt,
        course: t.course, mentor: t.mentor, messageCount: t._count.messages,
        lastMessage: t.messages[0] ? { role: t.messages[0].role, content: t.messages[0].content, createdAt: t.messages[0].createdAt } : null,
        unread: !!t.studentReadAt && t.studentReadAt < t.lastMessageAt,
      })));
    }
    if (method === "POST" && path.length === 1) {
      const input = await parseBody(req, doubtSchema);
      if (input.courseId) await myEnrollment(user.id, input.courseId);
      const now = new Date();
      const created = await prisma.doubtThread.create({
        data: {
          studentId: user.id, title: input.title, courseId: input.courseId ?? null,
          lastMessageAt: now, studentReadAt: now,
          messages: { create: { role: "student", authorId: user.id, content: input.message } },
        },
      });
      return ok(created, 201);
    }
    if (method === "GET" && second && path.length === 2) {
      const thread = await prisma.doubtThread.findFirst({
        where: { id: second, studentId: user.id },
        include: {
          course: { select: { id: true, title: true, code: true } },
          mentor: { select: userRef },
          messages: { orderBy: { createdAt: "asc" }, include: { author: { select: userRef } } },
        },
      });
      if (!thread) throw notFound("Thread not found.");
      if (!thread.studentReadAt || thread.studentReadAt < thread.lastMessageAt) {
        await prisma.doubtThread.update({ where: { id: thread.id }, data: { studentReadAt: new Date() } });
      }
      return ok(thread);
    }
    if (method === "POST" && second && third === "messages") {
      const input = await parseBody(req, doubtReplySchema);
      const thread = await prisma.doubtThread.findFirst({ where: { id: second, studentId: user.id } });
      if (!thread) throw notFound("Thread not found.");
      if (thread.status === "CLOSED") throw conflict("This thread is closed. Start a new question instead.");
      const now = new Date();
      const [message] = await prisma.$transaction([
        prisma.doubtMessage.create({ data: { threadId: thread.id, role: "student", authorId: user.id, content: input.content } }),
        prisma.doubtThread.update({
          where: { id: thread.id },
          data: { status: "OPEN", lastMessageAt: now, studentReadAt: now, mentorReadAt: null },
        }),
      ]);
      return ok(message, 201);
    }
    if (method === "POST" && second && third === "close") {
      const thread = await prisma.doubtThread.findFirst({ where: { id: second, studentId: user.id } });
      if (!thread) throw notFound("Thread not found.");
      await prisma.doubtThread.update({ where: { id: thread.id }, data: { status: "CLOSED" } });
      return ok({ closed: true });
    }
  }

  if (head === "office-hours") {
    if (method === "GET" && path.length === 1) {
      const courseIds = await myCourseIds(user.id);
      const now = new Date();
      const rows = await prisma.officeHour.findMany({
        where: {
          startsAt: { gte: now },
          status: "SCHEDULED",
          ...(courseIds.length ? { OR: [{ courseId: { in: courseIds } }, { courseId: null }] } : { courseId: null }),
        },
        include: {
          mentor: { select: userRef },
          course: { select: { id: true, title: true, code: true } },
          bookings: { where: { status: "BOOKED" }, select: { id: true, studentId: true, status: true } },
        },
        orderBy: { startsAt: "asc" }, take: 40,
      });
      return ok(rows.map((o) => ({
        id: o.id, startsAt: o.startsAt, endsAt: o.endsAt, mode: o.mode, location: o.location,
        mentor: o.mentor, course: o.course, capacity: o.capacity, status: o.status,
        booked: o.bookings.length,
        myBooking: o.bookings.find((b) => b.studentId === user.id) ?? null,
        full: o.bookings.length >= o.capacity,
      })));
    }
    if (method === "POST" && second && third === "book") {
      const input = await parseBody(req, officeHourNoteSchema);
      const slot = await prisma.officeHour.findUnique({ where: { id: second }, include: { bookings: { where: { status: "BOOKED" }, select: { id: true } } } });
      if (!slot) throw notFound("Office hour not found.");
      if (slot.status !== "SCHEDULED") throw conflict("This office hour is no longer open.");
      if (slot.startsAt <= new Date()) throw conflict("This office hour has already started.");
      const enrolled = await prisma.enrollment.findFirst({ where: { studentId: user.id, status: { in: [...LIVE] } }, select: { id: true } });
      if (!enrolled) throw forbidden("Office hours are open to enrolled students only.");
      if (slot.courseId) await myEnrollment(user.id, slot.courseId);
      if (slot.bookings.length >= slot.capacity) throw conflict("This office hour is full.");
      const booking = await prisma.officeHourBooking.upsert({
        where: { officeHourId_studentId: { officeHourId: slot.id, studentId: user.id } },
        create: { officeHourId: slot.id, studentId: user.id, note: input.note ?? null },
        update: { status: "BOOKED", note: input.note ?? null },
      });
      return ok(booking, 201);
    }
    if (method === "DELETE" && second && third === "book") {
      const updated = await prisma.officeHourBooking.updateMany({
        where: { officeHourId: second, studentId: user.id, status: "BOOKED" },
        data: { status: "CANCELLED" },
      });
      if (!updated.count) throw notFound("No booking found.");
      return ok({ cancelled: true });
    }
  }

  if (head === "attendance" && second === "appeals" && path.length === 2) {
    if (method === "GET") {
      return ok(await prisma.attendanceAppeal.findMany({
        where: { studentId: user.id },
        include: {
          attendance: { include: { session: { include: sessionInclude } } },
          reviewedBy: { select: userRef },
        },
        orderBy: { createdAt: "desc" }, take: 100,
      }).then((rows) => rows.map((a) => ({
        ...a,
        sessionTitle: a.attendance.session.title,
        sessionStartsAt: a.attendance.session.startsAt,
        currentStatus: a.attendance.status,
        course: courseOut(a.attendance.session.course),
      }))));
    }
  }
  if (method === "POST" && head === "attendance" && second && third === "appeal") {
    const input = await parseBody(req, appealSchema);
    const record = await prisma.attendanceRecord.findFirst({
      where: { id: second, studentId: user.id },
      include: { session: { select: { title: true, courseId: true } } },
    });
    if (!record) throw notFound("Attendance record not found.");
    if (record.status === input.requestedStatus) throw conflict("That is already the recorded status.");
    const pending = await prisma.attendanceAppeal.findFirst({ where: { attendanceId: record.id, status: "PENDING" }, select: { id: true } });
    if (pending) throw conflict("You already have a pending appeal for this class.");
    const appeal = await prisma.attendanceAppeal.create({
      data: { attendanceId: record.id, studentId: user.id, reason: input.reason, requestedStatus: input.requestedStatus },
    });
    const mentor = await prisma.classSession.findUnique({ where: { id: record.sessionId }, select: { mentorId: true } });
    if (mentor?.mentorId) {
      await notify({
        userId: mentor.mentorId, type: NOTIFICATION_TYPES.appeal,
        title: "New attendance appeal",
        body: `${record.session.title}: a student asked to change ${record.status} to ${input.requestedStatus}.`,
        href: "/portal/mentor/appeals",
      });
    }
    return ok(appeal, 201);
  }

  if (method === "POST" && head === "presence" && second === "heartbeat") {
    const input = await parseBody(req, heartbeatSchema);
    return ok(await heartbeat(user.id, input.sessionId));
  }
  if (method === "POST" && head === "sessions" && second && third === "join") {
    const session = await prisma.classSession.findUnique({ where: { id: second } });
    if (!session) throw notFound("Class session not found.");
    if (!["LIVE", "SCHEDULED"].includes(session.status)) throw conflict("This class is not open to join.");
    const enrolled = await prisma.enrollment.findFirst({
      where: { studentId: user.id, courseId: session.courseId, batchId: session.batchId, status: { in: [...LIVE] } }, select: { id: true },
    });
    if (!enrolled) throw forbidden("You are not enrolled in this class.");
    await prisma.classPresence.upsert({
      where: { sessionId_studentId: { sessionId: second, studentId: user.id } },
      create: { sessionId: second, studentId: user.id },
      update: { connectionCount: { increment: 1 }, leftAt: null },
    });
    // Joining never marks attendance by itself; only heartbeats accrue credited presence.
    return ok({ joined: true, meetingUrl: session.meetingUrl, status: session.status });
  }

  throw notFound("Unknown student endpoint.");
}
