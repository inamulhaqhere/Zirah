// Online admissions: a resumable public application wizard, the staff review queue and the
// funnel report. Every stage is recorded in ApplicationEvent, which is the funnel's source of
// truth — the report never counts anything that was not written here by the server.
import { createHash, randomBytes } from "node:crypto";
import type { ApplicationEventType, ApplicationStatus, DivisionCode, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { audit } from "@/lib/audit";
import { badRequest, conflict, notFound } from "@/lib/api/handler";
import { logEvent } from "@/lib/observability/logger";
import { assertDivisionAccess, divisionScope, type SessionUser } from "@/lib/rbac/guard";
import { normalizeEmail } from "@/lib/services/auth-shared";
import { hashPassword } from "@/lib/auth/password";
import { requestPasswordReset } from "@/lib/services/auth-password";
import { sendApplicationReceivedEmail, sendApplicationDecisionEmail, sendDocumentsRequestEmail } from "@/lib/email/admissions";
import { paymentAccountsForDivision } from "@/lib/services/payment-accounts";
import {
  KIND_CAP,
  MAX_ATTACHMENTS,
  MAX_EDUCATION_ENTRIES,
  MAX_ATTACHMENT_BYTES,
  documentProgress,
  isAttachmentKind,
  type AttachmentKind,
} from "@/lib/apply-document-slots";

const REFERENCE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function newReference(): string {
  let tail = "";
  const bytes = randomBytes(6);
  for (const b of bytes) tail += REFERENCE_ALPHABET[b % REFERENCE_ALPHABET.length];
  return `ZA-${new Date().getFullYear()}-${tail}`;
}

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Statuses that mean "this person already has an application in flight". */
const OPEN_STATUSES: ApplicationStatus[] = ["DRAFT", "SUBMITTED", "UNDER_REVIEW", "WAITLISTED"];

export type ApplicationStatusView = {
  reference: string;
  status: ApplicationStatus;
  firstName: string | null;
  currentStep: number;
  courseTitle: string | null;
  submittedAt: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  createdAt: string;
};

/** One funnel step. Failures are logged, never thrown: a lost event must not break a submit. */
async function recordEvent(
  type: ApplicationEventType,
  applicationId: string | null,
  sessionKey: string | null | undefined,
  meta?: Prisma.InputJsonValue,
): Promise<void> {
  try {
    await prisma.applicationEvent.create({ data: { applicationId, type, sessionKey: sessionKey ?? null, meta } });
    logEvent("info", "admissions.event", { type, applicationId });
  } catch (error) {
    logEvent("warn", "admissions.event_failed", { type, applicationId, error: error instanceof Error ? error.message : "unknown" });
  }
}

export async function startApplication(input: {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  divisionCode: DivisionCode;
  sessionKey?: string;
}): Promise<{ reference: string; token: string }> {
  const email = normalizeEmail(input.email);
  const existing = await prisma.application.findFirst({
    where: { email, status: { in: OPEN_STATUSES } },
    orderBy: { createdAt: "desc" },
    select: { id: true, reference: true },
  });
  if (existing) {
    // Returning applicant: keep the one open application instead of stacking duplicates.
    const token = randomBytes(32).toString("base64url");
    await prisma.application.update({ where: { id: existing.id }, data: { tokenHash: hashToken(token) } });
    await recordEvent("RESUMED", existing.id, input.sessionKey, { via: "new-attempt" });
    return { reference: existing.reference, token };
  }
  const token = randomBytes(32).toString("base64url");
  const created = await prisma.application.create({
    data: {
      reference: newReference(),
      tokenHash: hashToken(token),
      firstName: input.firstName,
      lastName: input.lastName,
      email,
      phone: input.phone ?? null,
      divisionCode: input.divisionCode,
      currentStep: 1,
    },
    select: { id: true, reference: true },
  });
  await recordEvent("STARTED", created.id, input.sessionKey, { divisionCode: input.divisionCode });
  return { reference: created.reference, token };
}

async function findByToken(token: string) {
  const application = await prisma.application.findFirst({
    where: { OR: [{ tokenHash: hashToken(token) }, { uploadTokenHash: hashToken(token) }] },
    include: { course: { select: { id: true, title: true, slug: true } } },
  });
  if (!application) throw notFound("This application link is not valid. Start a new application or check your email.");
  return application;
}

export type EducationEntry = {
  id: string;
  institute: string;
  qualification: string;
  yearFrom: number | null;
  yearTo: number | null;
  grade: string | null;
};

export type EducationEntryInput = {
  institute: string;
  qualification: string;
  yearFrom?: number | null;
  yearTo?: number | null;
  grade?: string | null;
};


export type ResumeView = ApplicationStatusView & {
  lastName: string | null;
  email: string | null;
  phone: string | null;
  divisionCode: DivisionCode | null;
  courseId: string | null;
  education: string | null;
  educationEntries: EducationEntry[];
  motivation: string | null;
  availability: string | null;
  city: string | null;
  dateOfBirth: string | null;
  preferredTiming: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
  heardAbout: string | null;
  identityNumber: string | null;
  documents: ApplicationDocumentView[];
};

export type ApplicationDocumentView = { id: string; kind: string; fileName: string; mimeType: string; sizeBytes: number; createdAt: string };

/**
 * Types are proven from the bytes, not from the browser-supplied Content-Type: a .pdf that is really
 * an executable or a mismatch between extension and content is rejected before anything is stored.
 */
function sniffMime(bytes: Uint8Array): string | null {
  const ascii = (start: number, length: number) =>
    Buffer.from(bytes.subarray(start, start + length)).toString("latin1");
  if (bytes.length >= 5 && ascii(0, 4) === "%PDF") return "application/pdf";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && bytes[0] === 0x89 && ascii(1, 3) === "PNG") return "image/png";
  if (bytes.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") return "image/webp";
  return null;
}

/** Uploads and removals stay open until a decision is recorded, so staff can ask for a missing file. */
const ATTACHABLE_STATUSES: ApplicationStatus[] = ["DRAFT", "SUBMITTED", "UNDER_REVIEW", "WAITLISTED"];

function birthDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Loads a draft for the wizard. Only the hashed token is stored, so this is the one read path. */
export async function resumeApplication(token: string, sessionKey?: string): Promise<ResumeView> {
  const a = await findByToken(token);
  await recordEvent("RESUMED", a.id, sessionKey, { via: "draft" });
  const [documents, educationEntries] = await Promise.all([
    prisma.applicationDocument.findMany({
      where: { applicationId: a.id },
      orderBy: { createdAt: "asc" },
      select: { id: true, kind: true, fileName: true, mimeType: true, sizeBytes: true, createdAt: true },
    }),
    prisma.applicationEducation.findMany({
      where: { applicationId: a.id },
      orderBy: { position: "asc" },
      select: { id: true, institute: true, qualification: true, yearFrom: true, yearTo: true, grade: true },
    }),
  ]);
  return {
    reference: a.reference,
    status: a.status,
    firstName: a.firstName,
    currentStep: a.currentStep,
    courseTitle: a.course?.title ?? null,
    submittedAt: a.submittedAt?.toISOString() ?? null,
    decidedAt: a.decidedAt?.toISOString() ?? null,
    decisionNote: a.decisionNote,
    createdAt: a.createdAt.toISOString(),
    lastName: a.lastName,
    email: a.email,
    phone: a.phone,
    divisionCode: a.divisionCode,
    courseId: a.courseId,
    education: a.education,
    educationEntries,
    motivation: a.motivation,
    availability: a.availability,
    city: a.city,
    dateOfBirth: a.dateOfBirth ? a.dateOfBirth.toISOString().slice(0, 10) : null,
    preferredTiming: a.preferredTiming,
    guardianName: a.guardianName,
    guardianPhone: a.guardianPhone,
    heardAbout: a.heardAbout,
    identityNumber: a.identityNumber,
    documents: documents.map((d) => ({ ...d, createdAt: d.createdAt.toISOString() })),
  };
}

/** Trims, drops empty rows and clamps the history to four entries. */
export function normalizeEducationEntries(input: EducationEntryInput[] | undefined): {
  institute: string;
  qualification: string;
  yearFrom: number | null;
  yearTo: number | null;
  grade: string | null;
  position: number;
}[] {
  if (!input) return [];
  const thisYear = new Date().getUTCFullYear();
  const year = (value: number | null | undefined) => {
    if (typeof value !== "number" || !Number.isFinite(value)) return null;
    const rounded = Math.round(value);
    return rounded >= 1950 && rounded <= thisYear + 1 ? rounded : null;
  };
  return input
    .map((entry) => ({
      institute: entry.institute.trim().slice(0, 160),
      qualification: entry.qualification.trim().slice(0, 160),
      yearFrom: year(entry.yearFrom),
      yearTo: year(entry.yearTo),
      grade: entry.grade?.trim().slice(0, 60) || null,
    }))
    .filter((entry) => entry.institute.length > 0 && entry.qualification.length > 0)
    .slice(0, MAX_EDUCATION_ENTRIES)
    .map((entry, position) => ({ ...entry, position }));
}

export async function saveApplicationStep(input: {
  token: string;
  step: number;
  firstName?: string;
  lastName?: string;
  phone?: string | null;
  divisionCode?: DivisionCode;
  courseId?: string | null;
  education?: string | null;
  educationEntries?: EducationEntryInput[];
  motivation?: string | null;
  availability?: string | null;
  city?: string | null;
  dateOfBirth?: string | null;
  preferredTiming?: string | null;
  guardianName?: string | null;
  guardianPhone?: string | null;
  heardAbout?: string | null;
  identityNumber?: string | null;
  sessionKey?: string;
}): Promise<{ reference: string; currentStep: number }> {
  const a = await findByToken(input.token);
  if (a.status !== "DRAFT") throw conflict("This application has already been submitted.");
  const entries = input.educationEntries === undefined ? null : normalizeEducationEntries(input.educationEntries);
  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.application.update({
      where: { id: a.id },
      data: {
        ...(input.firstName !== undefined ? { firstName: input.firstName } : {}),
        ...(input.lastName !== undefined ? { lastName: input.lastName } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.divisionCode !== undefined ? { divisionCode: input.divisionCode } : {}),
        ...(input.courseId !== undefined ? { courseId: input.courseId } : {}),
        ...(input.education !== undefined ? { education: input.education } : {}),
        ...(input.motivation !== undefined ? { motivation: input.motivation } : {}),
        ...(input.availability !== undefined ? { availability: input.availability } : {}),
        ...(input.city !== undefined ? { city: input.city } : {}),
        ...(input.dateOfBirth !== undefined ? { dateOfBirth: birthDate(input.dateOfBirth) } : {}),
        ...(input.preferredTiming !== undefined ? { preferredTiming: input.preferredTiming } : {}),
        ...(input.guardianName !== undefined ? { guardianName: input.guardianName } : {}),
        ...(input.guardianPhone !== undefined ? { guardianPhone: input.guardianPhone } : {}),
        ...(input.heardAbout !== undefined ? { heardAbout: input.heardAbout } : {}),
        ...(input.identityNumber !== undefined ? { identityNumber: input.identityNumber } : {}),
        currentStep: Math.max(a.currentStep, input.step),
      },
      select: { reference: true, currentStep: true },
    });
    if (entries) {
      // Wholesale replace: the wizard always sends the full history, so no row can be orphaned.
      await tx.applicationEducation.deleteMany({ where: { applicationId: a.id } });
      if (entries.length > 0) {
        await tx.applicationEducation.createMany({ data: entries.map((entry) => ({ ...entry, applicationId: a.id })) });
      }
    }
    return saved;
  });
  await recordEvent("STEP", a.id, input.sessionKey, { step: input.step });
  return updated;
}

export async function submitApplication(input: {
  token: string;
  courseId: string;
  education: string;
  motivation: string;
  availability: string;
  city: string;
  dateOfBirth: string;
  preferredTiming?: string;
  guardianName?: string;
  guardianPhone?: string;
  heardAbout?: string;
  identityNumber?: string;
  sessionKey?: string;
}): Promise<{ reference: string }> {
  const a = await findByToken(input.token);
  if (a.status !== "DRAFT") throw conflict("This application has already been submitted. Open your status page to check it.");
  if (!a.email || !a.firstName) throw badRequest("Add your name and email before submitting.");
  const course = await prisma.course.findUnique({ where: { id: input.courseId }, select: { id: true, title: true } });
  if (!course) throw badRequest("Choose a course from the list.");
  const updated = await prisma.application.update({
    where: { id: a.id },
    data: {
      courseId: course.id,
      education: input.education,
      motivation: input.motivation,
      availability: input.availability,
      city: input.city,
      dateOfBirth: birthDate(input.dateOfBirth),
      preferredTiming: input.preferredTiming ?? null,
      guardianName: input.guardianName ?? null,
      guardianPhone: input.guardianPhone ?? null,
      heardAbout: input.heardAbout ?? null,
      identityNumber: input.identityNumber ?? null,
      consentAt: new Date(),
      status: "SUBMITTED",
      submittedAt: new Date(),
      currentStep: 4,
    },
    select: { id: true, reference: true, firstName: true, email: true },
  });
  await recordEvent("SUBMITTED", updated.id, input.sessionKey, { courseId: course.id });
  if (updated.email && updated.firstName) {
    await sendApplicationReceivedEmail({
      to: updated.email,
      firstName: updated.firstName,
      reference: updated.reference,
      courseTitle: course.title,
      token: input.token,
    });
  }
  return { reference: updated.reference };
}

/** Attaches one document to a named slot. The resume token is the only credential. */
export async function addApplicationDocument(input: {
  token: string;
  kind: AttachmentKind;
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
}): Promise<ApplicationDocumentView> {
  const a = await findByToken(input.token);
  if (!ATTACHABLE_STATUSES.includes(a.status)) throw conflict("This application is closed for new attachments.");
  if (!isAttachmentKind(input.kind)) throw badRequest("Unknown document slot.");
  if (input.bytes.byteLength === 0) throw badRequest("That file is empty.");
  if (input.bytes.byteLength > MAX_ATTACHMENT_BYTES) throw badRequest("Each file must be 5 MB or smaller.");
  const sniffed = sniffMime(input.bytes);
  if (!sniffed) throw badRequest("That file is not a PDF or an image (JPG, PNG or WebP).");
  if (input.kind === "PHOTO" && !sniffed.startsWith("image/")) throw badRequest("Your photo must be an image.");
  if (input.kind === "RESUME" && sniffed !== "application/pdf") {
    throw badRequest("Your résumé must be a PDF. Print to PDF if you have a Word document.");
  }
  const [existing, sameKind] = await Promise.all([
    prisma.applicationDocument.count({ where: { applicationId: a.id } }),
    prisma.applicationDocument.count({ where: { applicationId: a.id, kind: input.kind } }),
  ]);
  // PHOTO and RESUME replace in place; certificates fill the three slots in upload order.
  if (sameKind > 0 && (input.kind === "PHOTO" || input.kind === "RESUME")) {
    await prisma.applicationDocument.deleteMany({ where: { applicationId: a.id, kind: input.kind } });
  } else if (sameKind >= KIND_CAP[input.kind]) {
    throw badRequest(input.kind === "CERTIFICATE" ? "Three certificates is the limit. Remove one to add another." : "That slot is already filled.");
  } else if (existing >= MAX_ATTACHMENTS) {
    throw badRequest("Eight attachments is the limit. Remove one to add another.");
  }
  const doc = await prisma.applicationDocument.create({
    data: {
      applicationId: a.id,
      kind: input.kind,
      fileName: input.fileName.slice(0, 200) || "attachment",
      mimeType: sniffed,
      sizeBytes: input.bytes.byteLength,
      bytes: Buffer.from(input.bytes),
    },
  });
  await recordEvent("STEP", a.id, undefined, { step: "document", kind: doc.kind, sizeBytes: doc.sizeBytes });
  return { id: doc.id, kind: doc.kind, fileName: doc.fileName, mimeType: doc.mimeType, sizeBytes: doc.sizeBytes, createdAt: doc.createdAt.toISOString() };
}

export async function removeApplicationDocument(token: string, documentId: string): Promise<void> {
  const a = await findByToken(token);
  if (!ATTACHABLE_STATUSES.includes(a.status)) throw conflict("This application is closed for changes.");
  const doc = await prisma.applicationDocument.findFirst({ where: { id: documentId, applicationId: a.id } });
  if (!doc) throw notFound("Attachment not found.");
  await prisma.applicationDocument.delete({ where: { id: doc.id } });
}

async function documentBytes(id: string) {
  const doc = await prisma.applicationDocument.findUnique({
    where: { id },
    select: { fileName: true, mimeType: true, bytes: true, applicationId: true },
  });
  if (!doc) throw notFound("Attachment not found.");
  return doc;
}

/** Download for the applicant, proven by the resume token they already hold. */
export async function applicationDocumentForApplicant(token: string, documentId: string) {
  const a = await findByToken(token);
  const doc = await documentBytes(documentId);
  if (doc.applicationId !== a.id) throw notFound("Attachment not found.");
  return doc;
}

/** Download for staff, scoped to the divisions they may review. */
export async function applicationDocumentForStaff(user: SessionUser, applicationId: string, documentId: string) {
  const a = await prisma.application.findUnique({ where: { id: applicationId }, select: { divisionCode: true } });
  if (!a) throw notFound("Application not found.");
  assertDivisionAccess(user, a.divisionCode);
  const doc = await documentBytes(documentId);
  if (doc.applicationId !== applicationId) throw notFound("Attachment not found.");
  return doc;
}

export async function applicationStatusByToken(token: string): Promise<ApplicationStatusView> {
  const a = await findByToken(token);
  return {
    reference: a.reference,
    status: a.status,
    firstName: a.firstName,
    currentStep: a.currentStep,
    courseTitle: a.course?.title ?? null,
    submittedAt: a.submittedAt?.toISOString() ?? null,
    decidedAt: a.decidedAt?.toISOString() ?? null,
    decisionNote: a.decisionNote,
    createdAt: a.createdAt.toISOString(),
  };
}

/** Status lookup without the emailed link: reference + the email it was filed under. */
export async function applicationStatusByReference(reference: string, email: string): Promise<ApplicationStatusView> {
  const a = await prisma.application.findFirst({
    where: { reference: reference.toUpperCase(), email: normalizeEmail(email) },
    include: { course: { select: { title: true } } },
  });
  if (!a) throw notFound("No application matches that reference and email.");
  return {
    reference: a.reference,
    status: a.status,
    firstName: a.firstName,
    currentStep: a.currentStep,
    courseTitle: a.course?.title ?? null,
    submittedAt: a.submittedAt?.toISOString() ?? null,
    decidedAt: a.decidedAt?.toISOString() ?? null,
    decisionNote: a.decisionNote,
    createdAt: a.createdAt.toISOString(),
  };
}

// ---------- Staff queue ----------

export type StaffApplicationRow = {
  id: string;
  reference: string;
  name: string;
  email: string | null;
  divisionCode: DivisionCode | null;
  courseTitle: string | null;
  status: ApplicationStatus;
  submittedAt: string | null;
  decidedAt: string | null;
  createdAt: string;
  docsHave: number;
  docsRequired: number;
  docsComplete: boolean;
};

/** Codes the actor may see; undefined = every division. */
function allowedDivisionCodes(user: SessionUser, codes: { id: string; code: DivisionCode }[]): DivisionCode[] | undefined {
  const ids = divisionScope(user);
  if (!ids) return undefined;
  return codes.filter((c) => ids.includes(c.id)).map((c) => c.code);
}

/**
 * Staff mark one file as looked at (or un-mark it), with a note for the next reviewer. Division access
 * is enforced here, not in the route: both the console and the API go through this function.
 */
export async function setDocumentReview(input: {
  user: SessionUser;
  applicationId: string;
  documentId: string;
  checked: boolean;
  note?: string | null;
}): Promise<{ id: string; reviewedAt: string | null; reviewNote: string | null; reviewedByName: string | null }> {
  const a = await prisma.application.findUnique({ where: { id: input.applicationId }, select: { divisionCode: true } });
  if (!a) throw notFound("Application not found.");
  assertDivisionAccess(input.user, a.divisionCode);
  const doc = await prisma.applicationDocument.findFirst({ where: { id: input.documentId, applicationId: input.applicationId } });
  if (!doc) throw notFound("Attachment not found.");
  const saved = await prisma.applicationDocument.update({
    where: { id: doc.id },
    data: {
      reviewedAt: input.checked ? new Date() : null,
      reviewedById: input.checked ? input.user.id : null,
      reviewNote: input.checked ? input.note?.trim().slice(0, 300) || null : null,
    },
    select: { id: true, reviewedAt: true, reviewNote: true, reviewedBy: { select: { firstName: true, lastName: true } } },
  });
  return {
    id: saved.id,
    reviewedAt: saved.reviewedAt ? saved.reviewedAt.toISOString() : null,
    reviewNote: saved.reviewNote,
    reviewedByName: saved.reviewedBy ? [saved.reviewedBy.firstName, saved.reviewedBy.lastName].filter(Boolean).join(" ") : null,
  };
}

/**
 * Asks the applicant for the documents the checklist is still missing. Mints a second credential so the
 * original draft link is untouched, then emails a link that opens the application in upload mode.
 */
export async function requestMissingDocuments(input: {
  user: SessionUser;
  applicationId: string;
}): Promise<{ sent: boolean; missing: string[]; error?: string }> {
  const a = await prisma.application.findUnique({
    where: { id: input.applicationId },
    include: { documents: { select: { kind: true } }, course: { select: { title: true } } },
  });
  if (!a) throw notFound("Application not found.");
  assertDivisionAccess(input.user, a.divisionCode);
  if (!a.email) return { sent: false, missing: [], error: "This application has no email address." };
  const progress = documentProgress(a.documents);
  if (progress.complete) return { sent: false, missing: [], error: "All required documents are already attached." };

  const token = randomBytes(24).toString("base64url");
  await prisma.application.update({ where: { id: a.id }, data: { uploadTokenHash: hashToken(token) } });
  await recordEvent("STEP", a.id, undefined, { step: "documents_requested", missing: progress.missing });
  const result = await sendDocumentsRequestEmail({
    to: a.email,
    firstName: a.firstName ?? "there",
    reference: a.reference,
    courseTitle: a.course?.title ?? "your course",
    missing: progress.missing,
    token,
  });
  return { sent: result.delivered, missing: progress.missing, error: result.delivered ? undefined : result.error };
}

export async function listApplications(
  user: SessionUser,
  query: { status?: ApplicationStatus | "ALL"; q?: string; page?: number; pageSize?: number; docs?: "all" | "incomplete" },
): Promise<{ rows: StaffApplicationRow[]; total: number; page: number; pageSize: number; counts: Record<string, number> }> {
  const codes = await prisma.division.findMany({ select: { id: true, code: true } });
  const allowed = allowedDivisionCodes(user, codes);
  const page = query.page ?? 1;
  const pageSize = Math.min(query.pageSize ?? 20, 100);
  const where: Prisma.ApplicationWhereInput = {
    ...(allowed ? { divisionCode: { in: allowed } } : {}),
    ...(query.status && query.status !== "ALL" ? { status: query.status } : { status: { not: "DRAFT" } }),
    ...(query.docs === "incomplete"
      ? {
          // Incomplete means at least one required slot is empty: photo, résumé or a certificate.
          NOT: {
            AND: [
              { documents: { some: { kind: "PHOTO" } } },
              { documents: { some: { kind: "RESUME" } } },
              { documents: { some: { kind: "CERTIFICATE" } } },
            ],
          },
        }
      : {}),
    ...(query.q
      ? {
          OR: [
            { reference: { contains: query.q, mode: "insensitive" } },
            { email: { contains: query.q, mode: "insensitive" } },
            { firstName: { contains: query.q, mode: "insensitive" } },
            { lastName: { contains: query.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const [rows, total, grouped] = await Promise.all([
    prisma.application.findMany({
      where,
      orderBy: [{ submittedAt: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { course: { select: { title: true } }, documents: { select: { kind: true } } },
    }),
    prisma.application.count({ where }),
    prisma.application.groupBy({
      by: ["status"],
      where: { ...(allowed ? { divisionCode: { in: allowed } } : {}), status: { not: "DRAFT" } },
      _count: { _all: true },
    }),
  ]);
  const counts: Record<string, number> = Object.fromEntries(grouped.map((g) => [g.status, g._count._all]));
  counts.ALL = grouped.reduce((sum, g) => sum + g._count._all, 0);
  return {
    rows: rows.map((a) => {
      const progress = documentProgress(a.documents);
      return {
        id: a.id,
        reference: a.reference,
        name: [a.firstName, a.lastName].filter(Boolean).join(" ") || "Unnamed applicant",
        email: a.email,
        divisionCode: a.divisionCode,
        courseTitle: a.course?.title ?? null,
        status: a.status,
        submittedAt: a.submittedAt?.toISOString() ?? null,
        decidedAt: a.decidedAt?.toISOString() ?? null,
        createdAt: a.createdAt.toISOString(),
        docsHave: progress.have,
        docsRequired: progress.required,
        docsComplete: progress.complete,
      };
    }),
    total,
    page,
    pageSize,
    counts,
  };
}

export async function applicationDetail(user: SessionUser, id: string) {
  const a = await prisma.application.findUnique({
    where: { id },
    include: {
      course: { select: { id: true, title: true, price: true, currency: true } },
      decidedBy: { select: { firstName: true, lastName: true } },
      events: { orderBy: { createdAt: "asc" }, select: { type: true, createdAt: true, meta: true } },
      documents: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          kind: true,
          fileName: true,
          mimeType: true,
          sizeBytes: true,
          createdAt: true,
          reviewedAt: true,
          reviewNote: true,
          reviewedBy: { select: { firstName: true, lastName: true } },
        },
      },
      educationEntries: { orderBy: { position: "asc" }, select: { id: true, institute: true, qualification: true, yearFrom: true, yearTo: true, grade: true } },
    },
  });
  if (!a) throw notFound("Application not found.");
  const codes = await prisma.division.findMany({ select: { id: true, code: true } });
  const allowed = allowedDivisionCodes(user, codes);
  if (allowed && a.divisionCode && !allowed.includes(a.divisionCode)) throw notFound("Application not found.");
  return {
    id: a.id,
    reference: a.reference,
    firstName: a.firstName,
    lastName: a.lastName,
    email: a.email,
    phone: a.phone,
    divisionCode: a.divisionCode,
    course: a.course ? { id: a.course.id, title: a.course.title, price: Number(a.course.price), currency: a.course.currency } : null,
    education: a.education,
    educationEntries: a.educationEntries,
    motivation: a.motivation,
    availability: a.availability,
    city: a.city,
    dateOfBirth: a.dateOfBirth ? a.dateOfBirth.toISOString().slice(0, 10) : null,
    preferredTiming: a.preferredTiming,
    guardianName: a.guardianName,
    guardianPhone: a.guardianPhone,
    heardAbout: a.heardAbout,
    identityNumber: a.identityNumber,
    documents: a.documents.map((d) => ({
      id: d.id,
      kind: d.kind,
      fileName: d.fileName,
      mimeType: d.mimeType,
      sizeBytes: d.sizeBytes,
      createdAt: d.createdAt.toISOString(),
      reviewedAt: d.reviewedAt ? d.reviewedAt.toISOString() : null,
      reviewNote: d.reviewNote,
      reviewedByName: d.reviewedBy ? [d.reviewedBy.firstName, d.reviewedBy.lastName].filter(Boolean).join(" ") : null,
    })),
    status: a.status,
    submittedAt: a.submittedAt?.toISOString() ?? null,
    decidedAt: a.decidedAt?.toISOString() ?? null,
    decisionNote: a.decisionNote,
    decidedBy: a.decidedBy ? `${a.decidedBy.firstName} ${a.decidedBy.lastName}` : null,
    studentId: a.studentId,
    createdAt: a.createdAt.toISOString(),
    events: a.events.map((e) => ({ type: e.type, at: e.createdAt.toISOString(), meta: e.meta })),
  };
}

export async function decideApplication(
  user: SessionUser,
  id: string,
  input: { status: "UNDER_REVIEW" | "WAITLISTED" | "ADMITTED" | "DECLINED"; note?: string; notify?: boolean },
): Promise<{ status: ApplicationStatus }> {
  const a = await prisma.application.findUnique({ where: { id }, include: { course: { select: { title: true } } } });
  if (!a) throw notFound("Application not found.");
  if (a.status === "DRAFT") throw badRequest("This application is still a draft and has not been submitted.");
  if (a.status === "WITHDRAWN") throw badRequest("This application was withdrawn.");
  const codes = await prisma.division.findMany({ select: { id: true, code: true } });
  const allowed = allowedDivisionCodes(user, codes);
  if (allowed && a.divisionCode && !allowed.includes(a.divisionCode)) throw notFound("Application not found.");
  const status = input.status;
  const decidedAt = status === "UNDER_REVIEW" ? a.decidedAt : new Date();
  await prisma.$transaction(async (tx) => {
    await tx.application.update({
      where: { id },
      data: {
        status,
        decisionNote: input.note ?? a.decisionNote,
        decidedAt,
        ...(status === "UNDER_REVIEW" ? {} : { decidedById: user.id }),
      },
    });
    await audit(tx, {
      actor: user,
      action: `application.${status.toLowerCase()}`,
      entityType: "Application",
      entityId: id,
      divisionId: null,
      before: { status: a.status },
      after: { status, note: input.note ?? null },
    });
  });
  await recordEvent("DECIDED", id, null, { status });
  if (input.notify !== false && a.email && a.firstName) {
    const accounts = status === "ADMITTED" ? await paymentAccountsForDivision(a.divisionCode) : [];
    await sendApplicationDecisionEmail({
      to: a.email,
      firstName: a.firstName,
      reference: a.reference,
      status,
      courseTitle: a.course?.title ?? "your chosen course",
      note: input.note ?? null,
      accounts: accounts.map((acc) => ({
        label: acc.label,
        bankName: acc.bankName,
        accountTitle: acc.accountTitle,
        accountNumber: acc.accountNumber,
        currency: acc.currency,
        instructions: acc.instructions,
      })),
    });
  }
  return { status };
}

/**
 * Turns an admitted application into an enrolled student: creates the account when the email
 * is new (and emails a set-password link), then creates the enrollment with the same rules the
 * admin enroll form uses — paid courses open as PAYMENT_PENDING with a pending payment record.
 */
export async function convertApplicationToStudent(
  user: SessionUser,
  id: string,
): Promise<{ studentId: string; enrollmentId: string; created: boolean }> {
  const a = await prisma.application.findUnique({ where: { id }, include: { course: true } });
  if (!a) throw notFound("Application not found.");
  if (a.status !== "ADMITTED") throw badRequest("Admit the application before converting it to an enrollment.");
  if (a.studentId) throw conflict("This application has already been converted.");
  if (!a.email || !a.firstName || !a.lastName) throw badRequest("The application is missing the applicant's name or email.");
  if (!a.course) throw badRequest("The application has no course to enroll into.");
  assertDivisionAccess(user, a.course.divisionId);

  const result = await prisma.$transaction(async (tx) => {
    let student = await tx.user.findUnique({ where: { email: a.email! }, select: { id: true, divisionId: true } });
    const created = !student;
    if (!student) {
      const passwordHash = hashPassword(randomBytes(24).toString("base64url"));
      const role = await tx.role.findUniqueOrThrow({ where: { key: "STUDENT" }, select: { id: true } });
      student = await tx.user.create({
        data: {
          email: a.email!,
          passwordHash,
          firstName: a.firstName!,
          lastName: a.lastName!,
          phone: a.phone,
          roleId: role.id,
          divisionId: a.course!.divisionId,
          status: "ACTIVE",
          mustChangePassword: true,
        },
        select: { id: true, divisionId: true },
      });
    }
    const paid = Number(a.course!.price) > 0;
    const enrollment = await tx.enrollment.create({
      data: {
        studentId: student.id,
        courseId: a.course!.id,
        divisionId: a.course!.divisionId,
        type: student.divisionId === a.course!.divisionId ? "DIRECT" : "CROSS_DIVISION",
        status: paid ? "PAYMENT_PENDING" : "ACTIVE",
        paymentStatus: paid ? "AWAITING_PAYMENT" : "NOT_REQUIRED",
        approvedById: user.id,
        approvedAt: new Date(),
      },
      select: { id: true },
    });
    if (paid) {
      await tx.paymentRecord.create({
        data: { enrollmentId: enrollment.id, studentId: student.id, amount: a.course!.price, currency: a.course!.currency, status: "PENDING" },
      });
    }
    await tx.timelineEvent.create({
      data: { studentId: student.id, enrollmentId: enrollment.id, type: "ENROLLMENT", title: `Enrolled in ${a.course!.title} (admissions)` },
    });
    await tx.application.update({ where: { id }, data: { studentId: student.id } });
    await audit(tx, {
      actor: user,
      action: "application.convert",
      entityType: "Application",
      entityId: id,
      divisionId: a.course!.divisionId,
      subjectUserId: student.id,
      after: { studentId: student.id, enrollmentId: enrollment.id },
    });
    return { studentId: student.id, enrollmentId: enrollment.id, created };
  });
  await recordEvent("CONVERTED", id, null, { studentId: result.studentId, enrollmentId: result.enrollmentId });
  if (result.created && a.email) {
    // Best effort: the student sets their own password through the normal reset flow.
    await requestPasswordReset(a.email, { ip: null, userAgent: "admissions-conversion", headers: null }).catch((error) => {
      logEvent("warn", "admissions.reset_email_failed", { applicationId: id, error: error instanceof Error ? error.message : "unknown" });
    });
  }
  return result;
}

// ---------- Funnel report ----------

export type FunnelStage = { key: string; label: string; count: number; rate: number | null };
export type FunnelReport = {
  since: string;
  stages: FunnelStage[];
  decisions: { admitted: number; waitlisted: number; declined: number; pending: number };
  weekly: { week: string; started: number; submitted: number }[];
};

/** Counts the applicant funnel over the last `days`: started → submitted → reviewed → admitted. */
export async function admissionsFunnel(days = 30): Promise<FunnelReport> {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const [started, submitted, reviewed, admitted, byStatus, weekly] = await Promise.all([
    prisma.application.count({ where: { createdAt: { gte: since } } }),
    prisma.application.count({ where: { submittedAt: { gte: since } } }),
    prisma.application.count({ where: { submittedAt: { gte: since }, status: { in: ["UNDER_REVIEW", "WAITLISTED", "ADMITTED", "DECLINED"] } } }),
    prisma.application.count({ where: { submittedAt: { gte: since }, status: "ADMITTED" } }),
    prisma.application.groupBy({ by: ["status"], where: { submittedAt: { gte: since } }, _count: { _all: true } }),
    prisma.$queryRaw<{ week: Date; started: bigint; submitted: bigint }[]>`
      SELECT date_trunc('week', "createdAt") AS week,
             COUNT(*)::bigint AS started,
             COUNT("submittedAt")::bigint AS submitted
      FROM "Application"
      WHERE "createdAt" >= ${since}
      GROUP BY 1
      ORDER BY 1 ASC
    `,
  ]);
  const statusCount = (s: ApplicationStatus) => byStatus.find((b) => b.status === s)?._count._all ?? 0;
  const rate = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 1000) / 10 : null);
  return {
    since: since.toISOString(),
    stages: [
      { key: "started", label: "Started", count: started, rate: 100 },
      { key: "submitted", label: "Submitted", count: submitted, rate: rate(submitted, started) },
      { key: "reviewed", label: "Reviewed", count: reviewed, rate: rate(reviewed, submitted) },
      { key: "admitted", label: "Admitted", count: admitted, rate: rate(admitted, submitted) },
    ],
    decisions: {
      admitted: statusCount("ADMITTED"),
      waitlisted: statusCount("WAITLISTED"),
      declined: statusCount("DECLINED"),
      pending: statusCount("SUBMITTED") + statusCount("UNDER_REVIEW"),
    },
    weekly: weekly.map((w) => ({ week: w.week.toISOString().slice(0, 10), started: Number(w.started), submitted: Number(w.submitted) })),
  };
}

