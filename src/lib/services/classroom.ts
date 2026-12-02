// Class sessions and attendance. Attendance is computed from verified presence seconds, never from a Join click.
import { z } from "zod";
import type { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { requirePermission, assertDivisionAccess, type SessionUser } from "@/lib/rbac/guard";
import { ok, notFound, badRequest, conflict, forbidden, parseBody } from "@/lib/api/handler";
import { audit } from "@/lib/audit";
import { notifyMany, NOTIFICATION_TYPES } from "@/lib/services/notifications";

export const ATTENDANCE_DEFAULTS = { minPresentRatio: 0.7, minPartialRatio: 0.4, lateGraceMinutes: 10, maxHeartbeatGapSeconds: 45 };

export async function attendancePolicy() {
  const setting = await prisma.systemSetting.findUnique({ where: { key: "attendance.policy" } });
  const value = (setting?.value ?? {}) as Record<string, unknown>;
  return {
    minPresentRatio: Number(value.minPresentRatio ?? ATTENDANCE_DEFAULTS.minPresentRatio),
    minPartialRatio: Number(value.minPartialRatio ?? ATTENDANCE_DEFAULTS.minPartialRatio),
    lateGraceMinutes: Number(value.lateGraceMinutes ?? ATTENDANCE_DEFAULTS.lateGraceMinutes),
    maxHeartbeatGapSeconds: Number(value.maxHeartbeatGapSeconds ?? ATTENDANCE_DEFAULTS.maxHeartbeatGapSeconds),
  };
}

/**
 * Tells everyone in the class that its time changed. A cancelled or moved
 * session is the one case where silence costs a student a wasted trip.
 */
async function notifySessionChange(sessionId: string, kind: "cancelled" | "rescheduled", startsAt: Date) {
  const session = await prisma.classSession.findUnique({
    where: { id: sessionId },
    include: {
      course: { select: { title: true } },
      batch: { select: { name: true, enrollments: { where: { status: { in: ["ACTIVE", "APPROVED", "COMPLETED"] } }, select: { studentId: true } } } },
    },
  });
  if (!session) return;
  const when = startsAt.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
  await notifyMany(
    session.batch.enrollments.map((e) => e.studentId),
    {
      type: NOTIFICATION_TYPES.account,
      title: kind === "cancelled" ? `Class cancelled: ${session.course.title}` : `Class moved: ${session.course.title}`,
      body: kind === "cancelled" ? `The ${when} session for ${session.batch.name} has been cancelled.` : `The session for ${session.batch.name} now starts ${when}.`,
      href: "/portal/student/schedule",
    },
  );
}

const sessionSchema = z.object({
  batchId: z.string().min(1), title: z.string().min(3).max(200),
  type: z.enum(["LECTURE", "LAB", "OFFICE_HOUR", "EXAM"]).default("LECTURE"),
  startsAt: z.coerce.date(), endsAt: z.coerce.date(),
  meetingUrl: z.string().url().max(2000).optional().nullable(),
  mentorId: z.string().min(1).optional(),
});
const manualSchema = z.object({
  sessionId: z.string().min(1), studentId: z.string().min(1),
  status: z.enum(["PRESENT", "LATE", "PARTIAL", "ABSENT", "EXCUSED"]), reason: z.string().min(3).max(1000),
});
const correctSchema = z.object({ status: z.enum(["PRESENT", "LATE", "PARTIAL", "ABSENT", "EXCUSED"]), reason: z.string().min(3).max(1000) });

async function canTeach(user: SessionUser, session: { mentorId: string; batchId: string }): Promise<boolean> {
  if (user.roleKey === "SUPER_ADMIN") return true;
  if (user.roleKey === "ACADEMIC_MANAGER") return true;
  if (session.mentorId === user.id) return true;
  const assigned = await prisma.batchMentor.findUnique({ where: { batchId_mentorId: { batchId: session.batchId, mentorId: user.id } } });
  return !!assigned;
}

async function scopedSession(user: SessionUser, id: string) {
  const session = await prisma.classSession.findUnique({ where: { id }, include: { batch: { select: { id: true, divisionId: true, courseId: true, name: true } } } });
  if (!session) throw notFound("Class session not found.");
  if (user.roleKey === "MENTOR") {
    if (!(await canTeach(user, session))) throw forbidden("You are not assigned to this class.");
  } else {
    assertDivisionAccess(user, session.batch.divisionId);
  }
  return session;
}

/** Finalize attendance for every enrolled student of the batch when a session ends. */
export async function settleAttendance(sessionId: string) {
  const session = await prisma.classSession.findUnique({ where: { id: sessionId }, include: { batch: true } });
  if (!session) throw notFound("Class session not found.");
  const policy = await attendancePolicy();
  const now = new Date();
  const effectiveEnd = session.endsAt < now ? session.endsAt : now;
  const sessionSeconds = Math.max(0, Math.floor((effectiveEnd.getTime() - session.startsAt.getTime()) / 1000));
  const enrollments = await prisma.enrollment.findMany({
    where: { batchId: session.batchId, status: { in: ["ACTIVE", "APPROVED", "COMPLETED"] } },
    select: { studentId: true },
  });
  const results = [];
  for (const { studentId } of enrollments) {
    const presence = await prisma.classPresence.findUnique({ where: { sessionId_studentId: { sessionId, studentId } } });
    const presentSeconds = Math.min(presence?.creditedSeconds ?? 0, sessionSeconds || (presence?.creditedSeconds ?? 0));
    const ratio = sessionSeconds > 0 ? presentSeconds / sessionSeconds : 0;
    let status: "PRESENT" | "LATE" | "PARTIAL" | "ABSENT" = "ABSENT";
    if (ratio >= policy.minPresentRatio) {
      const lateAfter = new Date(session.startsAt.getTime() + policy.lateGraceMinutes * 60_000);
      status = presence && presence.joinedAt > lateAfter ? "LATE" : "PRESENT";
    } else if (ratio >= policy.minPartialRatio) {
      status = "PARTIAL";
    }
    const record = await prisma.attendanceRecord.upsert({
      where: { sessionId_studentId: { sessionId, studentId } },
      create: { sessionId, studentId, status, presentSeconds, sessionSeconds, attendanceRatio: ratio },
      update: { status, presentSeconds, sessionSeconds, attendanceRatio: ratio, method: "AUTO_CALCULATED" },
    });
    results.push(record);
  }
  return results;
}

const sessionInclude = {
  batch: { select: { id: true, name: true, code: true, divisionId: true } },
  course: { select: { id: true, title: true, code: true } },
  mentor: { select: { id: true, firstName: true, lastName: true } },
} satisfies Prisma.ClassSessionInclude;

export async function sessionsDispatch(method: string, req: NextRequest, path: string[]): Promise<Response> {
  const [head, second] = path;

  if (method === "GET" && path.length === 0) {
    const { user } = await requirePermission("batches.view");
    const url = req.nextUrl;
    const rows = await prisma.classSession.findMany({
      where: {
        ...(user.roleKey === "SUPER_ADMIN" ? {} : user.roleKey === "MENTOR" ? { mentorId: user.id } : { batch: { divisionId: { in: user.divisionIds } } }),
        ...(url.searchParams.get("batchId") ? { batchId: url.searchParams.get("batchId") as string } : {}),
        ...(url.searchParams.get("status") ? { status: url.searchParams.get("status") as Prisma.EnumClassSessionStatusFilter["equals"] } : {}),
      },
      include: sessionInclude, orderBy: { startsAt: "desc" }, take: 200,
    });
    return ok(rows);
  }
  if (method === "POST" && path.length === 0) {
    const { user } = await requirePermission("classes.schedule");
    const input = await parseBody(req, sessionSchema);
    if (input.endsAt <= input.startsAt) throw badRequest("The end time must be after the start time.");
    const batch = await prisma.batch.findUnique({ where: { id: input.batchId } });
    if (!batch) throw notFound("Batch not found.");
    assertDivisionAccess(user, batch.divisionId);
    let mentorId = user.id;
    if (user.roleKey !== "MENTOR") {
      if (!input.mentorId) throw badRequest("Choose a mentor for this session.");
      mentorId = input.mentorId;
    }
    const assigned = await prisma.batchMentor.findUnique({ where: { batchId_mentorId: { batchId: batch.id, mentorId } } });
    if (!assigned) throw badRequest("The mentor is not assigned to this batch.");
    const session = await prisma.classSession.create({
      data: {
        batchId: batch.id, courseId: batch.courseId, mentorId, title: input.title, type: input.type,
        startsAt: input.startsAt, endsAt: input.endsAt,
        provider: input.meetingUrl ? "MANUAL_LINK" : "NONE", meetingUrl: input.meetingUrl ?? null,
      },
    });
    return ok(session, 201);
  }
  if (!head) throw notFound("Unknown session endpoint.");

  if (method === "GET" && path.length === 1) {
    const { user } = await requirePermission("batches.view");
    await scopedSession(user, head);
    const detail = await prisma.classSession.findUnique({
      where: { id: head },
      include: {
        ...sessionInclude,
        presence: { include: { student: { select: { id: true, firstName: true, lastName: true } } } },
        attendance: { include: { student: { select: { id: true, firstName: true, lastName: true } } } },
      },
    });
    return ok(detail);
  }
  if (method === "PATCH" && path.length === 1) {
    const { user } = await requirePermission("classes.schedule");
    const session = await scopedSession(user, head);
    if (session.status === "ENDED") throw conflict("An ended session cannot be rescheduled.");
    const input = await parseBody(req, sessionSchema.partial());
    const updated = await prisma.classSession.update({
      where: { id: session.id },
      data: { ...input, provider: input.meetingUrl ? "MANUAL_LINK" : input.meetingUrl === null ? "NONE" : session.provider },
    });
    if (input.startsAt && input.startsAt.getTime() !== session.startsAt.getTime()) {
      await notifySessionChange(session.id, "rescheduled", updated.startsAt);
    }
    return ok(updated);
  }
  if (method === "POST" && second === "start") {
    const { user } = await requirePermission("classes.conduct");
    const session = await scopedSession(user, head);
    if (session.status !== "SCHEDULED") throw conflict("Only a scheduled session can be started.");
    const updated = await prisma.classSession.update({ where: { id: session.id }, data: { status: "LIVE" } });
    return ok(updated);
  }
  if (method === "POST" && second === "end") {
    const { user } = await requirePermission("classes.conduct");
    const session = await scopedSession(user, head);
    if (session.status !== "LIVE") throw conflict("Only a live session can be ended.");
    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.classSession.update({ where: { id: session.id }, data: { status: "ENDED" } });
      await settleAttendance(session.id);
      await audit(tx, { actor: user, action: "session.end", entityType: "ClassSession", entityId: session.id, divisionId: session.batch.divisionId, request: req });
      return row;
    });
    return ok({ ...updated, attendance: await prisma.attendanceRecord.findMany({ where: { sessionId: session.id } }) });
  }
  if (method === "POST" && second === "cancel") {
    const { user } = await requirePermission("classes.schedule");
    const session = await scopedSession(user, head);
    if (session.status === "ENDED") throw conflict("An ended session cannot be cancelled.");
    const updated = await prisma.classSession.update({ where: { id: session.id }, data: { status: "CANCELLED" } });
    await notifySessionChange(session.id, "cancelled", session.startsAt);
    return ok(updated);
  }
  if (method === "POST" && second === "recalculate") {
    const { user } = await requirePermission("attendance.correct");
    const session = await scopedSession(user, head);
    if (session.status !== "ENDED") throw conflict("Attendance is calculated when a session ends.");
    return ok(await settleAttendance(session.id));
  }
  throw notFound("Unknown session endpoint.");
}

export async function attendanceDispatch(method: string, req: NextRequest, path: string[]): Promise<Response> {
  const [head, second] = path;

  if (method === "GET" && path.length === 0) {
    const { user } = await requirePermission("attendance.view");
    const url = req.nextUrl;
    const rows = await prisma.attendanceRecord.findMany({
      where: {
        ...(user.roleKey === "SUPER_ADMIN" ? {} : user.roleKey === "MENTOR" ? { session: { mentorId: user.id } } : { session: { batch: { divisionId: { in: user.divisionIds } } } }),
        ...(url.searchParams.get("sessionId") ? { sessionId: url.searchParams.get("sessionId") as string } : {}),
        ...(url.searchParams.get("studentId") ? { studentId: url.searchParams.get("studentId") as string } : {}),
        ...(url.searchParams.get("batchId") ? { session: { batchId: url.searchParams.get("batchId") as string } } : {}),
      },
      include: {
        student: { select: { id: true, firstName: true, lastName: true, email: true } },
        session: { include: { course: { select: { id: true, title: true, code: true } }, batch: { select: { id: true, name: true, code: true } } } },
        corrections: { orderBy: { createdAt: "desc" } },
      },
      orderBy: { createdAt: "desc" }, take: 300,
    });
    return ok(rows);
  }
  if (method === "POST" && head === "manual") {
    const { user } = await requirePermission("attendance.mark");
    const input = await parseBody(req, manualSchema);
    const session = await scopedSession(user, input.sessionId);
    const enrolled = await prisma.enrollment.findFirst({
      where: { studentId: input.studentId, batchId: session.batchId, status: { in: ["ACTIVE", "APPROVED", "COMPLETED"] } }, select: { id: true },
    });
    if (!enrolled) throw badRequest("This student is not enrolled in the session's batch.");
    const record = await prisma.$transaction(async (tx) => {
      const existing = await tx.attendanceRecord.findUnique({ where: { sessionId_studentId: { sessionId: session.id, studentId: input.studentId } } });
      const sessionSeconds = existing?.sessionSeconds ?? Math.max(0, Math.floor((session.endsAt.getTime() - session.startsAt.getTime()) / 1000));
      const saved = await tx.attendanceRecord.upsert({
        where: { sessionId_studentId: { sessionId: session.id, studentId: input.studentId } },
        create: {
          sessionId: session.id, studentId: input.studentId, status: input.status, method: "MANUAL",
          sessionSeconds, presentSeconds: ["PRESENT", "LATE"].includes(input.status) ? sessionSeconds : 0,
          attendanceRatio: ["PRESENT", "LATE"].includes(input.status) ? 1 : 0,
          correctedById: user.id, correctionReason: input.reason,
        },
        update: { status: input.status, method: "MANUAL", correctedById: user.id, correctionReason: input.reason },
      });
      if (existing) {
        await tx.attendanceCorrection.create({
          data: { attendanceId: saved.id, changedById: user.id, previousStatus: existing.status, newStatus: input.status, reason: input.reason },
        });
      }
      await audit(tx, {
        actor: user, action: "attendance.manual", entityType: "AttendanceRecord", entityId: saved.id, divisionId: session.batch.divisionId,
        subjectUserId: input.studentId, before: existing ? { status: existing.status } : undefined, after: { status: input.status, reason: input.reason }, request: req,
      });
      return saved;
    });
    return ok(record);
  }
  if (!head) throw notFound("Unknown attendance endpoint.");
  const record = await prisma.attendanceRecord.findUnique({ where: { id: head }, include: { session: { include: { batch: true } } } });
  if (!record) throw notFound("Attendance record not found.");

  if (method === "GET" && second === "history") {
    const { user } = await requirePermission("attendance.view");
    await scopedSession(user, record.sessionId);
    return ok(await prisma.attendanceCorrection.findMany({
      where: { attendanceId: record.id }, include: { changedBy: { select: { id: true, firstName: true, lastName: true } } }, orderBy: { createdAt: "desc" },
    }));
  }
  if (method === "DELETE" && second === "undo") {
    const { user } = await requirePermission("attendance.mark");
    const session = await scopedSession(user, record.sessionId);
    await prisma.$transaction(async (tx) => {
      await tx.attendanceRecord.delete({ where: { id: record.id } });
      await audit(tx, {
        actor: user, action: "attendance.undo", entityType: "AttendanceRecord", entityId: record.id, divisionId: session.batch.divisionId,
        subjectUserId: record.studentId, before: { status: record.status }, request: req,
      });
    });
    return ok({ id: record.id, undone: true });
  }
  if (method === "POST" && second === "correct") {
    const { user } = await requirePermission("attendance.correct");
    const session = await scopedSession(user, record.sessionId);
    const input = await parseBody(req, correctSchema);
    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.attendanceRecord.update({
        where: { id: record.id },
        data: {
          status: input.status, method: "MANUAL", correctedById: user.id, correctionReason: input.reason,
          presentSeconds: ["PRESENT", "LATE"].includes(input.status) ? record.sessionSeconds : record.presentSeconds,
          attendanceRatio: ["PRESENT", "LATE"].includes(input.status) ? 1 : record.attendanceRatio,
        },
      });
      await tx.attendanceCorrection.create({
        data: { attendanceId: record.id, changedById: user.id, previousStatus: record.status, newStatus: input.status, reason: input.reason },
      });
      await audit(tx, {
        actor: user, action: "attendance.correct", entityType: "AttendanceRecord", entityId: record.id, divisionId: session.batch.divisionId,
        subjectUserId: record.studentId, before: { status: record.status }, after: { status: input.status, reason: input.reason }, request: req,
      });
      return row;
    });
    return ok(updated);
  }
  throw notFound("Unknown attendance endpoint.");
}
