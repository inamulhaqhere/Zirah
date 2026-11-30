// Administrative reports computed from live database aggregates, always scoped to the reader's divisions.
// Raw SQL is used for the aggregations; every variable part is a bound parameter or a constant column name.
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { assertDivisionAccess, divisionScope, type SessionUser } from "@/lib/rbac/guard";

export type ReportQuery = { divisionId?: string; from?: Date; to?: Date };
/** `null` = unrestricted (SUPER_ADMIN without a division filter); an empty array yields no rows. */
type Scope = string[] | null;

async function reportScope(actor: SessionUser, divisionId?: string): Promise<Scope> {
  if (divisionId) {
    assertDivisionAccess(actor, divisionId);
    return [divisionId];
  }
  return divisionScope(actor) ?? null;
}

// Every raw query below aliases its tables; scope/range fragments must use the same alias as the query.
/** `column` is always a constant written in this file, never user input. */
function scopeFilter(ids: Scope, column: string): Prisma.Sql {
  if (ids === null) return Prisma.empty;
  if (ids.length === 0) return Prisma.sql`AND FALSE`;
  return Prisma.sql`AND ${Prisma.raw(column)} IN (${Prisma.join(ids)})`;
}

function range(column: string, from?: Date, to?: Date): Prisma.Sql {
  return Prisma.sql`${from ? Prisma.sql`AND ${Prisma.raw(column)} >= ${from}::timestamptz` : Prisma.empty} ${to ? Prisma.sql`AND ${Prisma.raw(column)} <= ${to}::timestamptz` : Prisma.empty}`;
}

const n = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));
const tally = <T extends string>(rows: { bucket: T; count: number }[]) => Object.fromEntries(rows.map((r) => [r.bucket, Number(r.count)])) as Record<T, number>;
const groupBy = <K extends string, V>(rows: V[], key: (row: V) => K): Map<K, V[]> => {
  const map = new Map<K, V[]>();
  for (const row of rows) map.set(key(row), [...(map.get(key(row)) ?? []), row]);
  return map;
};

export async function reportOverview(actor: SessionUser, q: ReportQuery) {
  const ids = await reportScope(actor, q.divisionId);
  const divisionCodes = ids ? await prisma.division.findMany({ where: { id: { in: ids } }, select: { code: true } }) : [];
  // Inquiries only carry a division code (a Postgres enum), so the id scope is translated into codes.
  // The column is cast to text so the comparison works with bound string parameters.
  const inquiryScope =
    ids === null || divisionCodes.length > 0
      ? ids === null
        ? Prisma.empty
        : Prisma.sql`AND "i"."divisionInterest"::text IN (${Prisma.join(divisionCodes.map((d) => d.code))})`
      : Prisma.sql`AND FALSE`;

  const [usersByRole, usersByStatus, coursesByStatus, enrollmentsByStatus, batchesByStatus, attendance, alertsOpen, payments, inquiries, pendingGrading, activeStudents] = await Promise.all([
    prisma.$queryRaw<{ bucket: string; count: number }[]>`SELECT r."key" AS bucket, COUNT(*)::int AS count FROM "User" u JOIN "Role" r ON r."id" = u."roleId" WHERE TRUE ${scopeFilter(ids, '"u"."divisionId"')} GROUP BY r."key"`,
    prisma.$queryRaw<{ bucket: string; count: number }[]>`SELECT u."status" AS bucket, COUNT(*)::int AS count FROM "User" u WHERE TRUE ${scopeFilter(ids, '"u"."divisionId"')} GROUP BY u."status"`,
    prisma.$queryRaw<{ bucket: string; count: number }[]>`SELECT c."status" AS bucket, COUNT(*)::int AS count FROM "Course" c WHERE TRUE ${scopeFilter(ids, '"c"."divisionId"')} GROUP BY c."status"`,
    prisma.$queryRaw<{ bucket: string; count: number }[]>`SELECT e."status" AS bucket, COUNT(*)::int AS count FROM "Enrollment" e WHERE TRUE ${scopeFilter(ids, '"e"."divisionId"')} ${range('"e"."enrolledAt"', q.from, q.to)} GROUP BY e."status"`,
    prisma.$queryRaw<{ bucket: string; count: number }[]>`SELECT b."status" AS bucket, COUNT(*)::int AS count FROM "Batch" b WHERE TRUE ${scopeFilter(ids, '"b"."divisionId"')} GROUP BY b."status"`,
    prisma.$queryRaw<{ records: number; avgRatio: number | null; present: number; late: number; partial: number; absent: number; excused: number }[]>`
      SELECT COUNT(*)::int AS "records", ROUND(AVG(ar."attendanceRatio")::numeric, 4)::float AS "avgRatio",
        COUNT(*) FILTER (WHERE ar."status" = 'PRESENT')::int AS present, COUNT(*) FILTER (WHERE ar."status" = 'LATE')::int AS late,
        COUNT(*) FILTER (WHERE ar."status" = 'PARTIAL')::int AS partial, COUNT(*) FILTER (WHERE ar."status" = 'ABSENT')::int AS absent,
        COUNT(*) FILTER (WHERE ar."status" = 'EXCUSED')::int AS excused
      FROM "AttendanceRecord" ar JOIN "ClassSession" s ON s."id" = ar."sessionId" JOIN "Batch" b ON b."id" = s."batchId"
      WHERE TRUE ${scopeFilter(ids, '"b"."divisionId"')} ${range('"s"."startsAt"', q.from, q.to)}`,
    prisma.$queryRaw<{ bucket: string; count: number }[]>`SELECT a."severity" AS bucket, COUNT(*)::int AS count FROM "InterventionAlert" a JOIN "User" su ON su."id" = a."studentId" WHERE a."status" IN ('OPEN', 'UNDER_REVIEW') ${scopeFilter(ids, '"su"."divisionId"')} ${range('"a"."createdAt"', q.from, q.to)} GROUP BY a."severity"`,
    prisma.$queryRaw<{ bucket: string; count: number; total: string; currency: string }[]>`SELECT p."status" AS bucket, COUNT(*)::int AS count, COALESCE(SUM(p."amount"), 0)::text AS total, MIN(p."currency") AS currency FROM "PaymentRecord" p JOIN "Enrollment" e ON e."id" = p."enrollmentId" WHERE TRUE ${scopeFilter(ids, '"e"."divisionId"')} ${range('"p"."createdAt"', q.from, q.to)} GROUP BY p."status"`,
    prisma.$queryRaw<{ bucket: string; count: number }[]>`SELECT i."status" AS bucket, COUNT(*)::int AS count FROM "Inquiry" i WHERE TRUE ${inquiryScope} ${range('"i"."createdAt"', q.from, q.to)} GROUP BY i."status"`,
    prisma.$queryRaw<{ count: number }[]>`SELECT COUNT(*)::int AS count FROM "Submission" sub JOIN "Assignment" a ON a."id" = sub."assignmentId" JOIN "Course" c ON c."id" = a."courseId" WHERE sub."status" IN ('SUBMITTED', 'LATE') ${scopeFilter(ids, '"c"."divisionId"')}`,
    prisma.$queryRaw<{ count: number }[]>`SELECT COUNT(DISTINCT e."studentId")::int AS count FROM "Enrollment" e WHERE e."status" IN ('ACTIVE', 'APPROVED') ${scopeFilter(ids, '"e"."divisionId"')}`,
  ]);

  const en = tally(enrollmentsByStatus);
  const finished = (en.COMPLETED ?? 0) + (en.FAILED ?? 0);
  return {
    scope: { divisionIds: ids, from: q.from ?? null, to: q.to ?? null },
    users: { byRole: tally(usersByRole), byStatus: tally(usersByStatus), total: usersByStatus.reduce((s, r) => s + Number(r.count), 0), activeStudents: Number(activeStudents[0]?.count ?? 0) },
    courses: { byStatus: tally(coursesByStatus), total: coursesByStatus.reduce((s, r) => s + Number(r.count), 0) },
    batches: { byStatus: tally(batchesByStatus) },
    enrollments: {
      byStatus: en,
      total: enrollmentsByStatus.reduce((s, r) => s + Number(r.count), 0),
      completionRatePct: finished ? Math.round(((en.COMPLETED ?? 0) / finished) * 1000) / 10 : null,
    },
    attendance: attendance[0] ? { records: Number(attendance[0].records), avgRatio: attendance[0].avgRatio, byStatus: { PRESENT: Number(attendance[0].present), LATE: Number(attendance[0].late), PARTIAL: Number(attendance[0].partial), ABSENT: Number(attendance[0].absent), EXCUSED: Number(attendance[0].excused) } } : null,
    openAlerts: { bySeverity: tally(alertsOpen), total: alertsOpen.reduce((s, r) => s + Number(r.count), 0) },
    pendingGrading: Number(pendingGrading[0]?.count ?? 0),
    payments: payments.map((p) => ({ status: p.bucket, count: Number(p.count), total: n(p.total), currency: p.currency })),
    inquiries: { byStatus: tally(inquiries), open: Number(inquiries.find((i) => i.bucket === "NEW")?.count ?? 0) },
  };
}

export async function reportMentors(actor: SessionUser, q: ReportQuery) {
  const ids = await reportScope(actor, q.divisionId);
  const batchScope = scopeFilter(ids, '"b"."divisionId"');
  const [mentors, batchStats, sessionStats, weekly, marking, grading, pending, feedbackGiven, teaching] = await Promise.all([
    prisma.$queryRaw<{ id: string; firstName: string; lastName: string; email: string; divisionCode: string | null; divisionName: string | null }[]>`
      SELECT u."id", u."firstName", u."lastName", u."email", d."code" AS "divisionCode", d."name" AS "divisionName"
      FROM "User" u JOIN "Role" r ON r."id" = u."roleId" LEFT JOIN "Division" d ON d."id" = u."divisionId"
      WHERE r."key" = 'MENTOR' AND u."status" <> 'DEACTIVATED' ${scopeFilter(ids, '"u"."divisionId"')} ORDER BY u."firstName", u."lastName"`,
    prisma.$queryRaw<{ mentorId: string; courses: number; students: number }[]>`
      SELECT bm."mentorId", COUNT(DISTINCT b."courseId")::int AS courses, COUNT(DISTINCT e."studentId") FILTER (WHERE e."status" IN ('ACTIVE', 'APPROVED', 'COMPLETED'))::int AS students
      FROM "BatchMentor" bm JOIN "Batch" b ON b."id" = bm."batchId" LEFT JOIN "Enrollment" e ON e."batchId" = b."id"
      WHERE TRUE ${batchScope} GROUP BY bm."mentorId"`,
    prisma.$queryRaw<{ mentorId: string; status: string; count: number; missed: number }[]>`
      SELECT s."mentorId", s."status", COUNT(*)::int AS count, COUNT(*) FILTER (WHERE s."status" = 'SCHEDULED' AND s."startsAt" < NOW())::int AS missed
      FROM "ClassSession" s JOIN "Batch" b ON b."id" = s."batchId"
      WHERE TRUE ${batchScope} ${range('"s"."startsAt"', q.from, q.to)} GROUP BY s."mentorId", s."status"`,
    prisma.$queryRaw<{ mentorId: string; week: string; count: number }[]>`
      SELECT s."mentorId", to_char(date_trunc('week', s."startsAt" AT TIME ZONE 'UTC'), 'IYYY-"W"IW') AS week, COUNT(*)::int AS count
      FROM "ClassSession" s JOIN "Batch" b ON b."id" = s."batchId"
      WHERE s."status" <> 'CANCELLED' ${batchScope} ${range('"s"."startsAt"', q.from, q.to)} GROUP BY s."mentorId", week`,
    prisma.$queryRaw<{ mentorId: string; ended: number; marked: number }[]>`
      SELECT s."mentorId", COUNT(*)::int AS ended, COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM "AttendanceRecord" ar WHERE ar."sessionId" = s."id"))::int AS marked
      FROM "ClassSession" s JOIN "Batch" b ON b."id" = s."batchId"
      WHERE s."status" = 'ENDED' ${batchScope} ${range('"s"."startsAt"', q.from, q.to)} GROUP BY s."mentorId"`,
    prisma.$queryRaw<{ mentorId: string; graded: number; avgTurnaroundHours: number | null; maxTurnaroundHours: number | null; withFeedback: number }[]>`
      SELECT sub."gradedById" AS "mentorId", COUNT(*)::int AS graded,
        ROUND((AVG(EXTRACT(EPOCH FROM (sub."gradedAt" - sub."submittedAt")) / 3600.0))::numeric, 2)::float AS "avgTurnaroundHours",
        ROUND((MAX(EXTRACT(EPOCH FROM (sub."gradedAt" - sub."submittedAt")) / 3600.0))::numeric, 2)::float AS "maxTurnaroundHours",
        COUNT(*) FILTER (WHERE sub."feedback" IS NOT NULL AND LENGTH(TRIM(sub."feedback")) > 0)::int AS "withFeedback"
      FROM "Submission" sub JOIN "Assignment" a ON a."id" = sub."assignmentId" JOIN "Course" c ON c."id" = a."courseId"
      WHERE sub."gradedById" IS NOT NULL AND sub."gradedAt" IS NOT NULL ${scopeFilter(ids, '"c"."divisionId"')} ${range('"sub"."gradedAt"', q.from, q.to)}
      GROUP BY sub."gradedById"`,
    prisma.$queryRaw<{ mentorId: string; count: number }[]>`
      SELECT bm."mentorId", COUNT(DISTINCT sub."id")::int AS count
      FROM "BatchMentor" bm JOIN "Batch" b ON b."id" = bm."batchId" JOIN "Enrollment" e ON e."batchId" = b."id"
      JOIN "Assignment" a ON a."courseId" = b."courseId" JOIN "Submission" sub ON sub."assignmentId" = a."id" AND sub."studentId" = e."studentId"
      WHERE sub."status" IN ('SUBMITTED', 'LATE') ${batchScope} GROUP BY bm."mentorId"`,
    prisma.$queryRaw<{ mentorId: string; count: number }[]>`
      SELECT f."authorId" AS "mentorId", COUNT(*)::int AS count FROM "Feedback" f JOIN "User" stu ON stu."id" = f."studentId"
      WHERE TRUE ${scopeFilter(ids, '"stu"."divisionId"')} ${range('"f"."createdAt"', q.from, q.to)} GROUP BY f."authorId"`,
    prisma.$queryRaw<{ mentorId: string; responses: number; clarity: number | null; engagement: number | null; support: number | null; fairness: number | null }[]>`
      SELECT "mentorId", COUNT(*)::int AS responses,
        ROUND(AVG((ratings->>'clarity')::numeric), 2)::float AS clarity, ROUND(AVG((ratings->>'engagement')::numeric), 2)::float AS engagement,
        ROUND(AVG((ratings->>'support')::numeric), 2)::float AS support, ROUND(AVG((ratings->>'fairness')::numeric), 2)::float AS fairness
      FROM "TeachingFeedback" GROUP BY "mentorId"`,
  ]);

  const sessionsBy = groupBy(sessionStats, (r) => r.mentorId);
  const weeklyBy = groupBy(weekly, (r) => r.mentorId);
  const pick = <T extends { mentorId: string }>(rows: T[], id: string) => rows.find((r) => r.mentorId === id);
  const pct = (num: number, den: number) => (den > 0 ? Math.round((num / den) * 1000) / 10 : null);

  const data = mentors.map((m) => {
    const sessions = sessionsBy.get(m.id) ?? [];
    const count = (status: string) => Number(sessions.find((s) => s.status === status)?.count ?? 0);
    const ended = count("ENDED");
    const missed = sessions.reduce((s, r) => s + Number(r.missed), 0);
    const weeks = weeklyBy.get(m.id) ?? [];
    const avgPerWeek = weeks.length ? weeks.reduce((s, w) => s + Number(w.count), 0) / weeks.length : null;
    const stdDev = avgPerWeek !== null ? Math.sqrt(weeks.reduce((s, w) => s + (Number(w.count) - avgPerWeek) ** 2, 0) / weeks.length) : null;
    const mark = pick(marking, m.id);
    const grade = pick(grading, m.id);
    const teach = pick(teaching, m.id);
    const dimensionScores = [teach?.clarity, teach?.engagement, teach?.support, teach?.fairness].filter((v): v is number => v !== null && v !== undefined);
    return {
      id: m.id,
      firstName: m.firstName,
      lastName: m.lastName,
      email: m.email,
      divisionCode: m.divisionCode,
      divisionName: m.divisionName,
      courses: Number(pick(batchStats, m.id)?.courses ?? 0),
      students: Number(pick(batchStats, m.id)?.students ?? 0),
      sessions: { scheduled: count("SCHEDULED") - missed, live: count("LIVE"), ended, cancelled: count("CANCELLED"), missed },
      // Share of past, non-cancelled sessions that were actually conducted, and how steady the weekly load is.
      teachingConsistencyPct: pct(ended, ended + missed),
      weeksActive: weeks.length,
      avgSessionsPerWeek: avgPerWeek !== null ? Math.round(avgPerWeek * 100) / 100 : null,
      weeklySessionStdDev: stdDev !== null ? Math.round(stdDev * 100) / 100 : null,
      grading: {
        pending: Number(pick(pending, m.id)?.count ?? 0),
        graded: Number(grade?.graded ?? 0),
        avgTurnaroundHours: grade?.avgTurnaroundHours ?? null,
        maxTurnaroundHours: grade?.maxTurnaroundHours ?? null,
        withFeedbackPct: pct(Number(grade?.withFeedback ?? 0), Number(grade?.graded ?? 0)),
      },
      attendanceMarkedPct: pct(Number(mark?.marked ?? 0), Number(mark?.ended ?? 0)),
      feedbackGiven: Number(pick(feedbackGiven, m.id)?.count ?? 0),
      studentFeedback: {
        responses: Number(teach?.responses ?? 0),
        clarity: teach?.clarity ?? null,
        engagement: teach?.engagement ?? null,
        support: teach?.support ?? null,
        fairness: teach?.fairness ?? null,
        overall: dimensionScores.length ? Math.round((dimensionScores.reduce((s, v) => s + v, 0) / dimensionScores.length) * 100) / 100 : null,
      },
    };
  });
  return { scope: { divisionIds: ids, from: q.from ?? null, to: q.to ?? null }, total: data.length, data };
}

const ATTENDANCE_COUNTS = Prisma.sql`COUNT(*)::int AS records, COUNT(DISTINCT ar."studentId")::int AS students,
  ROUND(AVG(ar."attendanceRatio")::numeric, 4)::float AS "avgRatio",
  COUNT(*) FILTER (WHERE ar."status" = 'PRESENT')::int AS present, COUNT(*) FILTER (WHERE ar."status" = 'LATE')::int AS late,
  COUNT(*) FILTER (WHERE ar."status" = 'PARTIAL')::int AS partial, COUNT(*) FILTER (WHERE ar."status" = 'ABSENT')::int AS absent,
  COUNT(*) FILTER (WHERE ar."status" = 'EXCUSED')::int AS excused`;

const attendanceRow = <T extends { records: number; students: number; avgRatio: number | null; present: number; late: number; partial: number; absent: number; excused: number }>(r: T) => ({
  records: Number(r.records),
  students: Number(r.students),
  avgRatio: r.avgRatio,
  byStatus: { PRESENT: Number(r.present), LATE: Number(r.late), PARTIAL: Number(r.partial), ABSENT: Number(r.absent), EXCUSED: Number(r.excused) },
});

export async function reportAttendance(actor: SessionUser, q: ReportQuery) {
  const ids = await reportScope(actor, q.divisionId);
  // Composed with the Prisma.sql tag (a plain template literal would stringify nested fragments and lose their parameters).
  const from = Prisma.sql`FROM "AttendanceRecord" ar JOIN "ClassSession" s ON s."id" = ar."sessionId" JOIN "Batch" b ON b."id" = s."batchId" JOIN "Course" c ON c."id" = s."courseId" JOIN "Division" d ON d."id" = b."divisionId" WHERE TRUE ${scopeFilter(ids, '"b"."divisionId"')} ${range('"s"."startsAt"', q.from, q.to)}`;
  const [summary, byBatch, byCourse, byDivision, weekly] = await Promise.all([
    prisma.$queryRaw<{ records: number; students: number; avgRatio: number | null; present: number; late: number; partial: number; absent: number; excused: number }[]>`SELECT ${ATTENDANCE_COUNTS} ${from}`,
    prisma.$queryRaw<{ id: string; name: string; code: string; courseTitle: string; records: number; students: number; avgRatio: number | null; present: number; late: number; partial: number; absent: number; excused: number }[]>`
      SELECT b."id", b."name", b."code", c."title" AS "courseTitle", ${ATTENDANCE_COUNTS} ${from} GROUP BY b."id", c."title" ORDER BY "avgRatio" ASC NULLS LAST, b."name"`,
    prisma.$queryRaw<{ id: string; title: string; code: string; records: number; students: number; avgRatio: number | null; present: number; late: number; partial: number; absent: number; excused: number }[]>`
      SELECT c."id", c."title", c."code", ${ATTENDANCE_COUNTS} ${from} GROUP BY c."id" ORDER BY "avgRatio" ASC NULLS LAST, c."title"`,
    prisma.$queryRaw<{ code: string; name: string; records: number; students: number; avgRatio: number | null; present: number; late: number; partial: number; absent: number; excused: number }[]>`
      SELECT d."code", d."name", ${ATTENDANCE_COUNTS} ${from} GROUP BY d."id" ORDER BY d."code"`,
    prisma.$queryRaw<{ week: string; records: number; avgRatio: number | null }[]>`
      SELECT to_char(date_trunc('week', s."startsAt" AT TIME ZONE 'UTC'), 'IYYY-"W"IW') AS week, COUNT(*)::int AS records, ROUND(AVG(ar."attendanceRatio")::numeric, 4)::float AS "avgRatio"
      ${from} GROUP BY week ORDER BY MIN(s."startsAt")`,
  ]);
  return {
    scope: { divisionIds: ids, from: q.from ?? null, to: q.to ?? null },
    summary: summary[0] ? attendanceRow(summary[0]) : null,
    byBatch: byBatch.map(({ id, name, code, courseTitle, ...r }) => ({ id, name, code, courseTitle, ...attendanceRow(r) })),
    byCourse: byCourse.map(({ id, title, code, ...r }) => ({ id, title, code, ...attendanceRow(r) })),
    byDivision: byDivision.map(({ code, name, ...r }) => ({ code, name, ...attendanceRow(r) })),
    weekly: weekly.map((w) => ({ week: w.week, records: Number(w.records), avgRatio: w.avgRatio })),
  };
}

export async function reportCourses(actor: SessionUser, q: ReportQuery) {
  const ids = await reportScope(actor, q.divisionId);
  const rows = await prisma.$queryRaw<
    {
      id: string; code: string; title: string; status: string; level: string; price: string; currency: string; divisionCode: string;
      enrollments: number; active: number; completed: number; pending: number; endedEarly: number; avgCompletedGrade: number | null; batches: number; revenueRecorded: string;
    }[]
  >`
    SELECT c."id", c."code", c."title", c."status", c."level", c."price"::text AS price, c."currency", d."code" AS "divisionCode",
      COUNT(e."id")::int AS enrollments,
      COUNT(e."id") FILTER (WHERE e."status" IN ('ACTIVE', 'APPROVED'))::int AS active,
      COUNT(e."id") FILTER (WHERE e."status" = 'COMPLETED')::int AS completed,
      COUNT(e."id") FILTER (WHERE e."status" IN ('PAYMENT_PENDING', 'PENDING_APPROVAL'))::int AS pending,
      COUNT(e."id") FILTER (WHERE e."status" IN ('WITHDRAWN', 'FAILED', 'REJECTED'))::int AS "endedEarly",
      ROUND(AVG(e."finalGrade") FILTER (WHERE e."status" = 'COMPLETED')::numeric, 2)::float AS "avgCompletedGrade",
      (SELECT COUNT(*) FROM "Batch" b WHERE b."courseId" = c."id")::int AS batches,
      COALESCE((SELECT SUM(p."amount") FROM "PaymentRecord" p JOIN "Enrollment" pe ON pe."id" = p."enrollmentId" WHERE pe."courseId" = c."id" AND p."status" IN ('RECORDED', 'VERIFIED')), 0)::text AS "revenueRecorded"
    FROM "Course" c JOIN "Division" d ON d."id" = c."divisionId"
    LEFT JOIN "Enrollment" e ON e."courseId" = c."id" ${range('"e"."enrolledAt"', q.from, q.to)}
    WHERE TRUE ${scopeFilter(ids, '"c"."divisionId"')}
    GROUP BY c."id", d."code" ORDER BY enrollments DESC, c."title"`;
  const totalEnrollments = rows.reduce((s, r) => s + Number(r.enrollments), 0);
  const totalCompleted = rows.reduce((s, r) => s + Number(r.completed), 0);
  return {
    scope: { divisionIds: ids, from: q.from ?? null, to: q.to ?? null },
    total: rows.length,
    summary: { enrollments: totalEnrollments, completed: totalCompleted, revenueRecorded: rows.reduce((s, r) => s + Number(r.revenueRecorded), 0) },
    data: rows.map((r) => ({
      id: r.id,
      code: r.code,
      title: r.title,
      status: r.status,
      level: r.level,
      price: n(r.price),
      currency: r.currency,
      divisionCode: r.divisionCode,
      enrollments: Number(r.enrollments),
      active: Number(r.active),
      completed: Number(r.completed),
      pending: Number(r.pending),
      endedEarly: Number(r.endedEarly),
      // Share of the enrollments that are not still awaiting approval/payment which reached COMPLETED.
      completionPct: Number(r.enrollments) - Number(r.pending) > 0 ? Math.round((Number(r.completed) / (Number(r.enrollments) - Number(r.pending))) * 1000) / 10 : null,
      avgCompletedGrade: r.avgCompletedGrade,
      batches: Number(r.batches),
      revenueRecorded: n(r.revenueRecorded),
    })),
  };
}

export async function reportInterventions(actor: SessionUser, q: ReportQuery) {
  const ids = await reportScope(actor, q.divisionId);
  const from = Prisma.sql`FROM "InterventionAlert" a JOIN "User" su ON su."id" = a."studentId" WHERE TRUE ${scopeFilter(ids, '"su"."divisionId"')} ${range('"a"."createdAt"', q.from, q.to)}`;
  const [byStatus, openByType, openBySeverity, resolution, byCourse, recent] = await Promise.all([
    prisma.$queryRaw<{ bucket: string; count: number }[]>`SELECT a."status" AS bucket, COUNT(*)::int AS count ${from} GROUP BY a."status"`,
    prisma.$queryRaw<{ bucket: string; count: number }[]>`SELECT a."type" AS bucket, COUNT(*)::int AS count ${from} AND a."status" IN ('OPEN', 'UNDER_REVIEW') GROUP BY a."type"`,
    prisma.$queryRaw<{ bucket: string; count: number }[]>`SELECT a."severity" AS bucket, COUNT(*)::int AS count ${from} AND a."status" IN ('OPEN', 'UNDER_REVIEW') GROUP BY a."severity"`,
    prisma.$queryRaw<{ avgHours: number | null; resolved: number }[]>`SELECT ROUND((AVG(EXTRACT(EPOCH FROM (a."resolvedAt" - a."createdAt")) / 3600.0) FILTER (WHERE a."resolvedAt" IS NOT NULL))::numeric, 1)::float AS "avgHours", COUNT(*) FILTER (WHERE a."resolvedAt" IS NOT NULL)::int AS resolved ${from}`,
    prisma.$queryRaw<{ id: string | null; title: string | null; code: string | null; open: number; high: number }[]>`
      SELECT c."id", c."title", c."code", COUNT(*)::int AS open, COUNT(*) FILTER (WHERE a."severity" = 'HIGH')::int AS high
      FROM "InterventionAlert" a JOIN "User" su ON su."id" = a."studentId" LEFT JOIN "Course" c ON c."id" = a."courseId"
      WHERE a."status" IN ('OPEN', 'UNDER_REVIEW') ${scopeFilter(ids, '"su"."divisionId"')} GROUP BY c."id" ORDER BY open DESC, high DESC`,
    prisma.interventionAlert.findMany({
      where: { status: { in: ["OPEN", "UNDER_REVIEW"] }, ...(ids ? { student: { divisionId: { in: ids } } } : {}), ...(q.from || q.to ? { createdAt: { ...(q.from ? { gte: q.from } : {}), ...(q.to ? { lte: q.to } : {}) } } : {}) },
      include: { student: { select: { id: true, firstName: true, lastName: true, email: true } }, course: { select: { id: true, title: true } }, batch: { select: { id: true, name: true } } },
      orderBy: [{ severity: "desc" }, { createdAt: "desc" }],
      take: 20,
    }),
  ]);
  const severityRank = { HIGH: 0, MEDIUM: 1, LOW: 2 };
  return {
    scope: { divisionIds: ids, from: q.from ?? null, to: q.to ?? null },
    total: byStatus.reduce((s, r) => s + Number(r.count), 0),
    byStatus: tally(byStatus),
    open: { byType: tally(openByType), bySeverity: tally(openBySeverity), total: openBySeverity.reduce((s, r) => s + Number(r.count), 0) },
    avgResolutionHours: resolution[0]?.avgHours ?? null,
    resolved: Number(resolution[0]?.resolved ?? 0),
    byCourse: byCourse.map((r) => ({ courseId: r.id, title: r.title ?? "No course linked", code: r.code, open: Number(r.open), high: Number(r.high) })),
    recentOpen: recent.map((a) => ({ id: a.id, type: a.type, severity: a.severity, status: a.status, createdAt: a.createdAt, student: a.student, course: a.course, batch: a.batch })),
    severityRank,
  };
}
