// Academic administration: courses, curriculum, batches, enrollments, manual payments, cross-division review.
import { z } from "zod";
import type { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { requirePermission, divisionWhere, assertDivisionAccess, type SessionUser } from "@/lib/rbac/guard";
import { ok, notFound, badRequest, conflict, forbidden, parseBody } from "@/lib/api/handler";
import { audit } from "@/lib/audit";
import { courseOut, enrollmentOut } from "./student-portal";
import { NOTIFICATION_TYPES } from "./notifications";
import { saveCourseThumbnail, deleteCourseThumbnail, courseThumbnailUrl } from "./course-images";

const id = z.string().min(1);
const courseFields = {
  title: z.string().min(3).max(160), shortDescription: z.string().min(10).max(400),
  description: z.string().min(20).max(20_000),
  level: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED", "PROFESSIONAL"]),
  language: z.string().min(2).max(60), languageRequirement: z.string().max(400).optional().nullable(),
  price: z.coerce.number().min(0).max(1_000_000).default(0), currency: z.string().length(3).default("PKR"),
  divisionId: id, durationWeeks: z.coerce.number().int().min(1).max(104).optional().nullable(),
  crossDivisionEligible: z.boolean().default(false),
  learningOutcomes: z.array(z.string().max(300)).max(30).default([]),
};
const courseSchema = z.object({ ...courseFields, code: z.string().regex(/^[A-Z0-9-]{3,20}$/), slug: z.string().regex(/^[a-z0-9-]{3,120}$/) });
const coursePatchSchema = z.object({ ...courseFields }).partial();
const moduleSchema = z.object({ title: z.string().min(2).max(200), description: z.string().max(4000).optional(), order: z.coerce.number().int().min(0) });
const lessonSchema = z.object({
  title: z.string().min(2).max(200), description: z.string().max(4000).optional(),
  type: z.enum(["READING", "VIDEO", "LIVE", "LAB", "QUIZ"]).default("READING"),
  contentUrl: z.string().max(2000).optional().nullable(), durationMinutes: z.coerce.number().int().min(0).max(2000).optional().nullable(),
  order: z.coerce.number().int().min(0), isPublished: z.boolean().default(false),
});
const assignmentSchema = z.object({
  title: z.string().min(3).max(200), description: z.string().min(3).max(20_000),
  type: z.enum(["FILE", "TEXT", "URL"]).default("FILE"), moduleId: id.optional().nullable(),
  maxScore: z.coerce.number().min(1).max(1000), dueAt: z.coerce.date(), availableFrom: z.coerce.date().optional().nullable(),
  allowLate: z.boolean().default(true), latePenaltyPct: z.coerce.number().int().min(0).max(100).default(0),
});
const questionSchema = z.object({
  id: z.string().min(1).max(60), prompt: z.string().min(3).max(4000),
  type: z.enum(["MCQ", "TRUE_FALSE", "SHORT"]).default("MCQ"),
  options: z.array(z.string().max(500)).max(10).default([]),
  points: z.coerce.number().min(0.5).max(100).default(1),
  correctAnswer: z.string().max(1000).optional(),
});
const quizSchema = z.object({
  title: z.string().min(3).max(200), description: z.string().max(4000).optional(), moduleId: id.optional().nullable(),
  passingScore: z.coerce.number().min(0).max(100).default(60),
  timeLimitMinutes: z.coerce.number().int().min(1).max(240).optional().nullable(),
  maxAttempts: z.coerce.number().int().min(1).max(10).default(2),
  questions: z.array(questionSchema).min(1).max(100),
});
const labSchema = z.object({
  title: z.string().min(3).max(200), description: z.string().min(3).max(20_000), moduleId: id.optional().nullable(),
  deliveryType: z.enum(["DOWNLOADABLE", "BROWSER"]).default("DOWNLOADABLE"),
  objectives: z.array(z.string().max(400)).max(30).default([]),
  readinessChecklist: z.array(z.object({ label: z.string().max(400), url: z.string().url().optional() })).max(30).default([]),
  estimatedMinutes: z.coerce.number().int().min(1).max(5000).optional().nullable(),
  externalUrl: z.string().url().max(2000).optional().nullable(), fileAssetId: id.optional().nullable(),
  order: z.coerce.number().int().min(0).default(0),
});
const milestoneSchema = z.object({ title: z.string().min(2).max(200), description: z.string().max(4000).optional(), order: z.coerce.number().int().min(0), rule: z.record(z.string(), z.unknown()).default({}) });
const resourceSchema = z.object({
  title: z.string().min(2).max(200), description: z.string().max(4000).optional(),
  type: z.enum(["NOTE", "SLIDE", "LAB_GUIDE", "QUIZ", "TEMPLATE", "OTHER"]).default("NOTE"),
  courseId: id.optional().nullable(), moduleId: id.optional().nullable(),
  fileAssetId: id.optional().nullable(), externalUrl: z.string().url().max(2000).optional().nullable(),
  isSharedLibrary: z.boolean().default(false), divisionId: id,
});
const batchSchema = z.object({
  courseId: id, name: z.string().min(2).max(120), code: z.string().regex(/^[A-Z0-9-]{3,24}$/),
  capacity: z.coerce.number().int().min(1).max(500).default(30),
  startDate: z.coerce.date(), endDate: z.coerce.date().optional().nullable(),
  schedule: z.array(z.record(z.string(), z.unknown())).max(30).default([]),
});
const enrollCreateSchema = z.object({ studentId: id, courseId: id, batchId: id.optional().nullable() });
const statusSchema = z.object({ status: z.enum(["ACTIVE", "COMPLETED", "WITHDRAWN", "REJECTED", "FAILED"]), reason: z.string().max(1000).optional() });
const paymentSchema = z.object({
  amount: z.coerce.number().positive().max(1_000_000), currency: z.string().length(3).default("PKR"),
  provider: z.enum(["MANUAL_RECORD", "BANK_TRANSFER"]).default("MANUAL_RECORD"),
  providerReference: z.string().min(3).max(200), notes: z.string().max(2000).optional(),
  receiptAssetId: z.string().min(1).optional().nullable(),
  verified: z.boolean().default(false),
});
const reviewSchema = z.object({ decision: z.enum(["APPROVED", "REJECTED"]), note: z.string().max(2000).optional() });

async function scopedCourse(user: SessionUser, courseId: string) {
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course) throw notFound("Course not found.");
  assertDivisionAccess(user, course.divisionId);
  return course;
}

export async function activatePaidEnrollment(tx: Prisma.TransactionClient, enrollmentId: string) {
  const enrollment = await tx.enrollment.findUnique({ where: { id: enrollmentId } });
  if (!enrollment) throw notFound("Enrollment not found.");
  const updated = await tx.enrollment.update({
    where: { id: enrollmentId },
    data: { status: "ACTIVE", paymentStatus: "VERIFIED", approvedAt: enrollment.approvedAt ?? new Date() },
  });
  const course = await tx.course.findUnique({ where: { id: enrollment.courseId }, select: { title: true } });
  await tx.notification.create({
    data: {
      userId: enrollment.studentId,
      type: NOTIFICATION_TYPES.payment,
      title: "Payment confirmed",
      body: `Your payment for ${course?.title ?? "your course"} is verified and the enrollment is active.`,
      href: "/portal/student/courses",
    },
  });
  return updated;
}

export async function coursesDispatch(method: string, req: NextRequest, path: string[]): Promise<Response> {
  const [head, second, third, fourth] = path;

  if (method === "GET" && path.length === 0) {
    const { user } = await requirePermission("courses.view");
    const url = req.nextUrl;
    const status = url.searchParams.get("status") ?? undefined;
    const search = url.searchParams.get("search")?.trim();
    const courses = await prisma.course.findMany({
      where: {
        ...divisionWhere(user),
        ...(status ? { status: status as Prisma.EnumCourseStatusFilter["equals"] } : {}),
        ...(search ? { OR: [{ title: { contains: search, mode: "insensitive" } }, { code: { contains: search, mode: "insensitive" } }] } : {}),
      },
      include: { division: { select: { id: true, code: true, name: true } }, _count: { select: { enrollments: true, batches: true, modules: true } } },
      orderBy: { updatedAt: "desc" }, take: 200,
    });
    return ok(courses);
  }
  if (method === "POST" && path.length === 0) {
    const { user } = await requirePermission("courses.create");
    const input = await parseBody(req, courseSchema);
    assertDivisionAccess(user, input.divisionId);
    const course = await prisma.course.create({
      data: { ...input, createdById: user.id, learningOutcomes: input.learningOutcomes as Prisma.InputJsonValue },
    });
    await audit(prisma, { actor: user, action: "course.create", entityType: "Course", entityId: course.id, divisionId: course.divisionId, after: course, request: req });
    return ok(course, 201);
  }

  // Curriculum item operations addressed by their own id.
  if (head === "modules" && second) {
    const courseModule = await prisma.courseModule.findUnique({ where: { id: second }, include: { course: true } });
    if (!courseModule) throw notFound("Module not found.");
    if (method === "POST" && third === "lessons") {
      const { user } = await requirePermission("courses.create");
      assertDivisionAccess(user, courseModule.course.divisionId);
      const input = await parseBody(req, lessonSchema);
      return ok(await prisma.lesson.create({ data: { ...input, moduleId: courseModule.id, createdById: user.id } }), 201);
    }
    if (method === "PATCH") {
      const { user } = await requirePermission("courses.create");
      assertDivisionAccess(user, courseModule.course.divisionId);
      const input = await parseBody(req, moduleSchema.partial());
      return ok(await prisma.courseModule.update({ where: { id: courseModule.id }, data: input }));
    }
    if (method === "DELETE") {
      const { user } = await requirePermission("courses.create");
      assertDivisionAccess(user, courseModule.course.divisionId);
      await prisma.courseModule.delete({ where: { id: courseModule.id } });
      return ok({ deleted: true });
    }
  }
  if (["lessons", "assignments", "quizzes", "labs", "milestones", "resources"].includes(head ?? "") && second && path.length === 2) {
    const model = head === "lessons" ? "lesson" : head === "assignments" ? "assignment" : head === "quizzes" ? "quiz" : head === "labs" ? "lab" : head === "milestones" ? "milestone" : "resource";
    const delegate = prisma[model] as unknown as {
      findUnique: (a: { where: { id: string }; include?: unknown }) => Promise<({ courseId?: string | null; moduleId?: string | null } & { id: string }) | null>;
      update: (a: { where: { id: string }; data: unknown }) => Promise<unknown>;
      delete: (a: { where: { id: string } }) => Promise<unknown>;
    };
    const record = await delegate.findUnique({ where: { id: second } });
    if (!record) throw notFound("Item not found.");
    let courseId = record.courseId ?? null;
    if (!courseId && record.moduleId) {
      const courseModule = await prisma.courseModule.findUnique({ where: { id: record.moduleId }, select: { courseId: true } });
      courseId = courseModule?.courseId ?? null;
    }
    if (!courseId) throw badRequest("This item is not linked to a course.");
    const { user } = await requirePermission(model === "quiz" ? "quizzes.manage" : model === "lab" ? "labs.manage" : model === "resource" ? "resources.manage" : "courses.create");
    const course = await scopedCourse(user, courseId);
    if (method === "PATCH") {
      const schema = model === "lesson" ? lessonSchema.partial() : model === "assignment" ? assignmentSchema.partial() : model === "quiz" ? quizSchema.partial() : model === "lab" ? labSchema.partial() : model === "milestone" ? milestoneSchema.partial() : resourceSchema.partial();
      const input = await parseBody(req, schema);
      const updated = await delegate.update({ where: { id: second }, data: input });
      await audit(prisma, { actor: user, action: `${model}.update`, entityType: model, entityId: second, divisionId: course.divisionId, after: input, request: req });
      return ok(updated);
    }
    if (method === "DELETE") {
      await delegate.delete({ where: { id: second } });
      await audit(prisma, { actor: user, action: `${model}.delete`, entityType: model, entityId: second, divisionId: course.divisionId, request: req });
      return ok({ deleted: true });
    }
  }

  if (!head) throw notFound("Unknown course endpoint.");
  const course = await scopedCourse((await requirePermission("courses.view")).user, head);

  if (second === "thumbnail") {
    if (method === "POST") return saveCourseThumbnail(req, course.id);
    if (method === "DELETE") return deleteCourseThumbnail(req, course.id);
  }

  if (method === "GET" && path.length === 1) {
    const detail = await prisma.course.findUnique({
      where: { id: course.id },
      include: {
        division: { select: { id: true, code: true, name: true } },
        modules: { include: { lessons: { orderBy: { order: "asc" } } }, orderBy: { order: "asc" } },
        assignments: { orderBy: { dueAt: "asc" } }, quizzes: true, labs: { orderBy: { order: "asc" } },
        milestones: { orderBy: { order: "asc" } },
        batches: { include: { mentors: { include: { mentor: { select: { id: true, firstName: true, lastName: true } } } } } },
        resources: true,
      },
    });
    if (!detail) throw notFound("Course not found.");
    return ok({ ...detail, thumbnailUrl: courseThumbnailUrl(detail.slug, detail.thumbnailKey) });
  }
  if (method === "PATCH" && path.length === 1) {
    await requirePermission("courses.create");
    const input = await parseBody(req, coursePatchSchema);
    if (input.divisionId) assertDivisionAccess((await requirePermission("courses.create")).user, input.divisionId);
    const updated = await prisma.course.update({ where: { id: course.id }, data: { ...input, learningOutcomes: input.learningOutcomes as Prisma.InputJsonValue | undefined } });
    return ok(updated);
  }
  if (method === "POST" && second === "submit") {
    await requirePermission("courses.create");
    if (!["DRAFT", "REJECTED"].includes(course.status)) throw conflict("Only drafts can be submitted for approval.");
    return ok(await prisma.course.update({ where: { id: course.id }, data: { status: "PENDING_APPROVAL", rejectionNote: null } }));
  }
  if (method === "POST" && (second === "approve" || second === "reject")) {
    const { user } = await requirePermission("curriculum.approve");
    if (course.status !== "PENDING_APPROVAL") throw conflict("This course is not awaiting approval.");
    if (second === "approve") {
      const updated = await prisma.course.update({ where: { id: course.id }, data: { status: "APPROVED", approvedById: user.id, approvedAt: new Date() } });
      await audit(prisma, { actor: user, action: "course.approve", entityType: "Course", entityId: course.id, divisionId: course.divisionId, request: req });
      return ok(updated);
    }
    const { note } = await parseBody(req, z.object({ note: z.string().min(3).max(2000) }));
    const updated = await prisma.course.update({ where: { id: course.id }, data: { status: "REJECTED", rejectionNote: note } });
    await audit(prisma, { actor: user, action: "course.reject", entityType: "Course", entityId: course.id, divisionId: course.divisionId, after: { note }, request: req });
    return ok(updated);
  }
  if (method === "POST" && (second === "publish" || second === "archive")) {
    const { user } = await requirePermission("courses.publish");
    if (second === "publish" && !["APPROVED", "PUBLISHED"].includes(course.status)) throw conflict("A course must be approved before it can be published.");
    const updated = await prisma.course.update({
      where: { id: course.id },
      data: second === "publish" ? { status: "PUBLISHED", publishedAt: new Date() } : { status: "ARCHIVED" },
    });
    await audit(prisma, { actor: user, action: `course.${second}`, entityType: "Course", entityId: course.id, divisionId: course.divisionId, request: req });
    return ok(updated);
  }

  if (method === "POST" && second === "modules") {
    const { user } = await requirePermission("courses.create");
    const input = await parseBody(req, moduleSchema);
    return ok(await prisma.courseModule.create({ data: { ...input, courseId: course.id, createdById: user.id } }), 201);
  }
  if (method === "POST" && ["assignments", "quizzes", "labs", "milestones", "resources"].includes(second ?? "")) {
    const kind = second as string;
    const { user } = await requirePermission(kind === "quizzes" ? "quizzes.manage" : kind === "labs" ? "labs.manage" : kind === "resources" ? "resources.manage" : "courses.create");
    if (kind === "assignments") {
      const input = await parseBody(req, assignmentSchema);
      return ok(await prisma.assignment.create({ data: { ...input, courseId: course.id, createdById: user.id } }), 201);
    }
    if (kind === "quizzes") {
      const input = await parseBody(req, quizSchema);
      for (const q of input.questions) {
        if (q.type !== "SHORT" && q.correctAnswer === undefined) throw badRequest(`Question "${q.prompt.slice(0, 40)}" needs a correct answer.`);
        if (q.type === "MCQ" && q.options.length < 2) throw badRequest(`Question "${q.prompt.slice(0, 40)}" needs at least two options.`);
      }
      return ok(await prisma.quiz.create({
        data: { ...input, courseId: course.id, createdById: user.id, questions: input.questions as unknown as Prisma.InputJsonValue },
      }), 201);
    }
    if (kind === "labs") {
      const input = await parseBody(req, labSchema);
      return ok(await prisma.lab.create({
        data: {
          ...input, courseId: course.id, createdById: user.id,
          objectives: input.objectives as Prisma.InputJsonValue, readinessChecklist: input.readinessChecklist as unknown as Prisma.InputJsonValue,
        },
      }), 201);
    }
    if (kind === "milestones") {
      const input = await parseBody(req, milestoneSchema);
      return ok(await prisma.milestone.create({ data: { ...input, courseId: course.id, rule: input.rule as Prisma.InputJsonValue } }), 201);
    }
    const input = await parseBody(req, resourceSchema.omit({ divisionId: true }));
    return ok(await prisma.resource.create({
      data: { ...input, courseId: course.id, divisionId: course.divisionId, ownerId: user.id },
    }), 201);
  }
  throw notFound("Unknown course endpoint.");
}

export async function resourcesDispatch(method: string, req: NextRequest, path: string[]): Promise<Response> {
  if (method === "GET" && path.length === 0) {
    const { user } = await requirePermission("resources.view");
    const rows = await prisma.resource.findMany({
      where: { ...divisionWhere(user), OR: [{ isSharedLibrary: true }, { ownerId: user.id }, { course: { isNot: null } }] },
      include: { course: { select: { id: true, title: true, code: true } }, fileAsset: { select: { id: true, fileName: true, sizeBytes: true, mimeType: true } } },
      orderBy: { createdAt: "desc" }, take: 200,
    });
    return ok(rows);
  }
  if (method === "POST" && path.length === 0) {
    const { user } = await requirePermission("resources.manage");
    const input = await parseBody(req, resourceSchema);
    assertDivisionAccess(user, input.divisionId);
    if (!input.fileAssetId && !input.externalUrl) throw badRequest("Attach a file or an external URL.");
    return ok(await prisma.resource.create({ data: { ...input, ownerId: user.id } }), 201);
  }
  if (method === "DELETE" && path.length === 1) {
    const { user } = await requirePermission("resources.manage");
    const resource = await prisma.resource.findUnique({ where: { id: path[0] } });
    if (!resource) throw notFound("Resource not found.");
    assertDivisionAccess(user, resource.divisionId);
    if (user.roleKey === "MENTOR" && resource.ownerId !== user.id) throw forbidden("Mentors can only delete their own resources.");
    await prisma.resource.delete({ where: { id: resource.id } });
    return ok({ deleted: true });
  }
  throw notFound("Unknown resource endpoint.");
}

export async function batchesDispatch(method: string, req: NextRequest, path: string[]): Promise<Response> {
  const [head, second, third] = path;
  if (method === "GET" && path.length === 0) {
    const { user } = await requirePermission("batches.view");
    const rows = await prisma.batch.findMany({
      where: { ...divisionWhere(user), ...(user.roleKey === "MENTOR" ? { mentors: { some: { mentorId: user.id } } } : {}) },
      include: {
        course: { select: { id: true, title: true, code: true } }, division: { select: { code: true, name: true } },
        mentors: { include: { mentor: { select: { id: true, firstName: true, lastName: true } } } },
        _count: { select: { enrollments: true, sessions: true } },
      },
      orderBy: { startDate: "desc" }, take: 200,
    });
    return ok(rows);
  }
  if (method === "POST" && path.length === 0) {
    const { user } = await requirePermission("batches.manage");
    const input = await parseBody(req, batchSchema);
    const course = await scopedCourse(user, input.courseId);
    if (input.endDate && input.endDate < input.startDate) throw badRequest("The end date must be after the start date.");
    const batch = await prisma.batch.create({
      data: { ...input, divisionId: course.divisionId, createdById: user.id, schedule: input.schedule as Prisma.InputJsonValue },
    });
    await audit(prisma, { actor: user, action: "batch.create", entityType: "Batch", entityId: batch.id, divisionId: batch.divisionId, after: { name: batch.name, code: batch.code }, request: req });
    return ok(batch, 201);
  }
  if (!head) throw notFound("Unknown batch endpoint.");
  const batch = await prisma.batch.findUnique({ where: { id: head }, include: { course: true } });
  if (!batch) throw notFound("Batch not found.");

  if (method === "GET" && path.length === 1) {
    const { user } = await requirePermission("batches.view");
    assertDivisionAccess(user, batch.divisionId);
    const detail = await prisma.batch.findUnique({
      where: { id: batch.id },
      include: {
        course: true, division: true,
        mentors: { include: { mentor: { select: { id: true, firstName: true, lastName: true, email: true } } } },
        enrollments: { include: { student: { select: { id: true, firstName: true, lastName: true, email: true } } } },
        sessions: { orderBy: { startsAt: "desc" }, take: 50 },
      },
    });
    return ok(detail);
  }
  if (method === "PATCH" && path.length === 1) {
    const { user } = await requirePermission("batches.manage");
    assertDivisionAccess(user, batch.divisionId);
    const input = await parseBody(req, batchSchema.partial().extend({ status: z.enum(["PLANNED", "ACTIVE", "COMPLETED", "CANCELLED"]).optional() }));
    return ok(await prisma.batch.update({ where: { id: batch.id }, data: { ...input, schedule: input.schedule as Prisma.InputJsonValue | undefined } }));
  }
  if (method === "POST" && second === "mentors") {
    const { user } = await requirePermission("mentors.assign");
    assertDivisionAccess(user, batch.divisionId);
    const input = await parseBody(req, z.object({ mentorId: id, role: z.string().max(30).default("LEAD") }));
    const mentor = await prisma.user.findFirst({ where: { id: input.mentorId, role: { key: "MENTOR" }, status: "ACTIVE" } });
    if (!mentor) throw badRequest("The selected user is not an active mentor.");
    const assigned = await prisma.batchMentor.upsert({
      where: { batchId_mentorId: { batchId: batch.id, mentorId: mentor.id } },
      create: { batchId: batch.id, mentorId: mentor.id, role: input.role, assignedById: user.id },
      update: { role: input.role },
    });
    await audit(prisma, { actor: user, action: "batch.mentor.assign", entityType: "Batch", entityId: batch.id, divisionId: batch.divisionId, subjectUserId: mentor.id, request: req });
    return ok(assigned, 201);
  }
  if (method === "DELETE" && second === "mentors" && third) {
    const { user } = await requirePermission("mentors.assign");
    assertDivisionAccess(user, batch.divisionId);
    await prisma.batchMentor.delete({ where: { batchId_mentorId: { batchId: batch.id, mentorId: third } } });
    return ok({ deleted: true });
  }
  if (method === "POST" && second === "assign-students") {
    const { user } = await requirePermission("students.enroll");
    assertDivisionAccess(user, batch.divisionId);
    const input = await parseBody(req, z.object({ enrollmentIds: z.array(id).min(1).max(200) }));
    const result = await prisma.enrollment.updateMany({
      where: { id: { in: input.enrollmentIds }, courseId: batch.courseId, divisionId: batch.divisionId },
      data: { batchId: batch.id },
    });
    if (result.count !== input.enrollmentIds.length) throw conflict("Some enrollments do not belong to this batch's course and division.");
    return ok({ assigned: result.count });
  }
  throw notFound("Unknown batch endpoint.");
}

export async function enrollmentsDispatch(method: string, req: NextRequest, path: string[]): Promise<Response> {
  const [head, second] = path;

  if (method === "GET" && head === "cross-division" && path.length === 1) {
    const { user } = await requirePermission("crossdivision.approve");
    const rows = await prisma.crossDivisionRequest.findMany({
      where: user.roleKey === "SUPER_ADMIN" ? {} : { toDivisionId: { in: user.divisionIds } },
      include: {
        student: { select: { id: true, firstName: true, lastName: true, email: true } },
        course: { select: { id: true, title: true, code: true, price: true, currency: true } },
        fromDivision: { select: { code: true, name: true } }, toDivision: { select: { code: true, name: true } },
      },
      orderBy: { createdAt: "desc" }, take: 200,
    });
    return ok(rows);
  }
  if (method === "POST" && head === "cross-division" && second) {
    const { user } = await requirePermission("crossdivision.approve");
    const input = await parseBody(req, reviewSchema);
    const request = await prisma.crossDivisionRequest.findUnique({ where: { id: second }, include: { course: true, student: { select: { id: true, firstName: true, lastName: true } } } });
    if (!request) throw notFound("Request not found.");
    if (request.status !== "PENDING") throw conflict("This request has already been reviewed.");
    if (user.roleKey !== "SUPER_ADMIN" && !user.divisionIds.includes(request.toDivisionId)) throw forbidden("This request belongs to another division.");
    const result = await prisma.$transaction(async (tx) => {
      const reviewed = await tx.crossDivisionRequest.update({
        where: { id: request.id },
        data: { status: input.decision, reviewedById: user.id, reviewNote: input.note ?? null, reviewedAt: new Date() },
      });
      let enrollment = null;
      if (input.decision === "APPROVED") {
        const paid = Number(request.course.price) > 0;
        enrollment = await tx.enrollment.upsert({
          where: { studentId_courseId: { studentId: request.studentId, courseId: request.courseId } },
          create: {
            studentId: request.studentId, courseId: request.courseId, divisionId: request.toDivisionId, type: "CROSS_DIVISION",
            status: paid ? "PAYMENT_PENDING" : "ACTIVE", paymentStatus: paid ? "AWAITING_PAYMENT" : "NOT_REQUIRED",
            approvedById: user.id, approvedAt: new Date(),
          },
          update: { status: paid ? "PAYMENT_PENDING" : "ACTIVE", type: "CROSS_DIVISION", approvedById: user.id, approvedAt: new Date() },
        });
        if (paid) {
          await tx.paymentRecord.create({
            data: { enrollmentId: enrollment.id, studentId: request.studentId, amount: request.course.price, currency: request.course.currency, status: "PENDING" },
          });
        }
        await tx.timelineEvent.create({
          data: { studentId: request.studentId, enrollmentId: enrollment.id, type: "ENROLLMENT", title: `Cross-division enrollment approved: ${request.course.title}` },
        });
        await tx.notification.create({
          data: {
            userId: request.studentId,
            type: NOTIFICATION_TYPES.enrollment,
            title: paid ? "Cross-division request approved" : "Enrollment active",
            body: paid
              ? `You can now enroll in ${request.course.title}. Submit your payment to activate it.`
              : `You are enrolled in ${request.course.title}.`,
            href: paid ? "/portal/student/payments" : "/portal/student/courses",
          },
        });
      } else {
        await tx.notification.create({
          data: {
            userId: request.studentId,
            type: NOTIFICATION_TYPES.enrollment,
            title: "Cross-division request declined",
            body: `Your request to join ${request.course.title} was not approved.${input.note ? ` Reason: ${input.note}` : ""}`,
            href: "/portal/student/discover",
          },
        });
      }
      await audit(tx, {
        actor: user, action: `crossdivision.${input.decision.toLowerCase()}`, entityType: "CrossDivisionRequest", entityId: request.id,
        divisionId: request.toDivisionId, subjectUserId: request.studentId, before: { status: request.status }, after: { status: input.decision, note: input.note }, request: req,
      });
      return { request: reviewed, enrollment };
    });
    return ok(result);
  }

  if (method === "GET" && path.length === 0) {
    const { user } = await requirePermission("students.view");
    const url = req.nextUrl;
    const rows = await prisma.enrollment.findMany({
      where: {
        ...divisionWhere(user),
        ...(url.searchParams.get("status") ? { status: url.searchParams.get("status") as Prisma.EnumEnrollmentStatusFilter["equals"] } : {}),
        ...(url.searchParams.get("courseId") ? { courseId: url.searchParams.get("courseId") as string } : {}),
        ...(url.searchParams.get("batchId") ? { batchId: url.searchParams.get("batchId") as string } : {}),
      },
      include: {
        course: { select: { id: true, title: true, code: true } }, batch: { select: { id: true, name: true, code: true } },
        student: { select: { id: true, firstName: true, lastName: true, email: true } }, division: { select: { code: true } },
      },
      orderBy: { createdAt: "desc" }, take: 300,
    });
    return ok(rows);
  }
  if (method === "POST" && path.length === 0) {
    const { user } = await requirePermission("students.enroll");
    const input = await parseBody(req, enrollCreateSchema);
    const course = await scopedCourse(user, input.courseId);
    const student = await prisma.user.findFirst({ where: { id: input.studentId, role: { key: "STUDENT" } } });
    if (!student) throw badRequest("The selected user is not a student.");
    if (student.divisionId !== course.divisionId && !course.crossDivisionEligible) {
      throw forbidden("Cross-division enrollment requires an approved cross-division request.");
    }
    if (student.divisionId !== course.divisionId) {
      const approved = await prisma.crossDivisionRequest.findFirst({
        where: { studentId: student.id, courseId: course.id, status: "APPROVED" }, select: { id: true },
      });
      if (!approved) throw forbidden("Cross-division enrollment requires an approved cross-division request.");
    }
    const paid = Number(course.price) > 0;
    const enrollment = await prisma.$transaction(async (tx) => {
      const created = await tx.enrollment.create({
        data: {
          studentId: student.id, courseId: course.id, divisionId: course.divisionId, batchId: input.batchId ?? null,
          type: student.divisionId === course.divisionId ? "DIRECT" : "CROSS_DIVISION",
          status: paid ? "PAYMENT_PENDING" : "ACTIVE", paymentStatus: paid ? "AWAITING_PAYMENT" : "NOT_REQUIRED",
          approvedById: user.id, approvedAt: new Date(),
        },
        include: { course: { select: { id: true, title: true, code: true, slug: true, level: true, language: true, description: true, shortDescription: true, durationWeeks: true, thumbnailKey: true, division: { select: { code: true } } } }, batch: { select: { id: true, name: true, code: true } } },
      });
      if (paid) await tx.paymentRecord.create({ data: { enrollmentId: created.id, studentId: student.id, amount: course.price, currency: course.currency, status: "PENDING" } });
      await tx.timelineEvent.create({ data: { studentId: student.id, enrollmentId: created.id, type: "ENROLLMENT", title: `Enrolled in ${course.title}` } });
      await audit(tx, { actor: user, action: "enrollment.create", entityType: "Enrollment", entityId: created.id, divisionId: course.divisionId, subjectUserId: student.id, after: { status: created.status }, request: req });
      return created;
    });
    return ok(enrollmentOut(enrollment), 201);
  }

  if (!head) throw notFound("Unknown enrollment endpoint.");
  const enrollment = await prisma.enrollment.findUnique({ where: { id: head }, include: { course: true, student: { select: { id: true, firstName: true, lastName: true } } } });
  if (!enrollment) throw notFound("Enrollment not found.");

  if (method === "POST" && second === "payment") {
    const { user } = await requirePermission("payments.record");
    assertDivisionAccess(user, enrollment.divisionId);
    const input = await parseBody(req, paymentSchema);
    if (input.receiptAssetId) {
      const asset = await prisma.fileAsset.findUnique({ where: { id: input.receiptAssetId }, select: { id: true } });
      if (!asset) throw badRequest("The receipt file could not be found. Upload it again and retry.");
    }
    const result = await prisma.$transaction(async (tx) => {
      // Manual record of an external payment only. No gateway is called and nothing is simulated.
      const payment = await tx.paymentRecord.create({
        data: {
          enrollmentId: enrollment.id, studentId: enrollment.studentId, amount: input.amount, currency: input.currency,
          provider: input.provider, providerReference: input.providerReference, notes: input.notes ?? null,
          receiptAssetId: input.receiptAssetId ?? null,
          status: input.verified ? "VERIFIED" : "RECORDED", recordedById: user.id, recordedAt: new Date(),
          verifiedAt: input.verified ? new Date() : null,
        },
      });
      const updated = input.verified
        ? await activatePaidEnrollment(tx, enrollment.id)
        : await tx.enrollment.update({ where: { id: enrollment.id }, data: { paymentStatus: "RECORDED" } });
      await audit(tx, {
        actor: user, action: "payment.record", entityType: "PaymentRecord", entityId: payment.id, divisionId: enrollment.divisionId,
        subjectUserId: enrollment.studentId, after: { amount: input.amount, currency: input.currency, reference: input.providerReference, verified: input.verified }, request: req,
      });
      return { payment, enrollment: updated };
    });
    return ok(result, 201);
  }
  if (method === "POST" && second === "status") {
    const { user } = await requirePermission("students.enroll");
    assertDivisionAccess(user, enrollment.divisionId);
    const input = await parseBody(req, statusSchema);
    if (input.status === "ACTIVE" && enrollment.paymentStatus !== "NOT_REQUIRED" && enrollment.paymentStatus !== "VERIFIED") {
      throw conflict("A paid enrollment can only be activated after its payment is verified.");
    }
    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.enrollment.update({
        where: { id: enrollment.id },
        data: { status: input.status, completedAt: input.status === "COMPLETED" ? new Date() : null, approvedById: user.id, approvedAt: new Date() },
      });
      const course = await tx.course.findUnique({ where: { id: enrollment.courseId }, select: { title: true } });
      const sentence: Record<string, { title: string; body: string }> = {
        ACTIVE: { title: "Enrollment approved", body: `${course?.title ?? "Your course"} is now active.` },
        COMPLETED: { title: "Course completed", body: `You completed ${course?.title ?? "your course"}. Your certificate can now be issued.` },
        REJECTED: { title: "Enrollment not approved", body: `Your enrollment in ${course?.title ?? "the course"} was rejected.${input.reason ? ` Reason: ${input.reason}` : ""}` },
      };
      const message = sentence[input.status];
      if (message) {
        await tx.notification.create({
          data: {
            userId: enrollment.studentId,
            type: NOTIFICATION_TYPES.enrollment,
            title: message.title,
            body: message.body,
            href: "/portal/student/courses",
          },
        });
      }
      await audit(tx, {
        actor: user, action: "enrollment.status", entityType: "Enrollment", entityId: enrollment.id, divisionId: enrollment.divisionId,
        subjectUserId: enrollment.studentId, before: { status: enrollment.status }, after: { status: input.status, reason: input.reason }, request: req,
      });
      return row;
    });
    return ok(updated);
  }
  throw notFound("Unknown enrollment endpoint.");
}

export { courseOut };
