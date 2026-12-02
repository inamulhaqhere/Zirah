// Certificates: issued only for completed enrollments; every lifecycle change is recorded.
import { randomBytes } from "node:crypto";
import { z } from "zod";
import type { NextRequest } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { prisma } from "@/lib/db/client";
import { requirePermission, requireSession, divisionWhere, assertDivisionAccess } from "@/lib/rbac/guard";
import { readSetting } from "@/lib/services/admin-settings";
import { certificateTemplateSchema, DEFAULT_CERTIFICATE_TEMPLATE } from "@/lib/validation/admin";
import { ok, notFound, conflict, parseBody } from "@/lib/api/handler";
import { audit } from "@/lib/audit";
import { NOTIFICATION_TYPES } from "./notifications";
import { sendCertificateEmail } from "@/lib/email/messages";

const INCLUDE = {
  course: { select: { id: true, title: true, code: true } },
  division: { select: { code: true, name: true } },
  issuedBy: { select: { id: true, firstName: true, lastName: true } },
  events: { include: { actor: { select: { id: true, firstName: true, lastName: true } } }, orderBy: { createdAt: "desc" } },
} as const;

export async function certificatesDispatch(method: string, req: NextRequest, path: string[]): Promise<Response> {
  const [head, second] = path;

  if (method === "GET" && path.length === 0) {
    const { user } = await requirePermission("certificates.view");
    const rows = await prisma.certificate.findMany({
      where: { ...divisionWhere(user) }, include: INCLUDE, orderBy: { issueDate: "desc" }, take: 300,
    });
    return ok(rows);
  }
  if (method === "POST" && head === "issue") {
    const { user } = await requirePermission("certificates.issue");
    const { enrollmentId } = await parseBody(req, z.object({ enrollmentId: z.string().min(1) }));
    const enrollment = await prisma.enrollment.findUnique({
      where: { id: enrollmentId }, include: { student: true, course: true },
    });
    if (!enrollment) throw notFound("Enrollment not found.");
    assertDivisionAccess(user, enrollment.divisionId);
    if (enrollment.status !== "COMPLETED") throw conflict("Certificates can only be issued for completed enrollments.");
    const existing = await prisma.certificate.findUnique({ where: { enrollmentId } });
    if (existing) throw conflict("A certificate already exists for this enrollment.");
    const certificateId = `ZA-${new Date().getFullYear()}-${randomBytes(4).toString("hex").toUpperCase()}`;
    const certificate = await prisma.$transaction(async (tx) => {
      const created = await tx.certificate.create({
        data: {
          certificateId, enrollmentId, studentId: enrollment.studentId, courseId: enrollment.courseId,
          divisionId: enrollment.divisionId, studentName: `${enrollment.student.firstName} ${enrollment.student.lastName}`,
          courseTitle: enrollment.course.title, finalGrade: enrollment.finalGrade, issueDate: new Date(), issuedById: user.id,
        },
        include: INCLUDE,
      });
      await tx.certificateEvent.create({ data: { certificateId: created.id, action: "ISSUED", actorId: user.id } });
      await tx.notification.create({
        data: {
          userId: enrollment.studentId,
          type: NOTIFICATION_TYPES.certificate,
          title: "Certificate issued",
          body: `Your certificate for ${enrollment.course.title} is ready (${certificateId}).`,
          href: "/portal/student/certificates",
        },
      });
      await tx.timelineEvent.create({
        data: { studentId: enrollment.studentId, enrollmentId, type: "CERTIFICATE_ISSUED", title: `Certificate issued: ${enrollment.course.title}`, metadata: { certificateId } },
      });
      await audit(tx, { actor: user, action: "certificate.issue", entityType: "Certificate", entityId: created.id, divisionId: enrollment.divisionId, subjectUserId: enrollment.studentId, after: { certificateId }, request: req });
      return created;
    });
    await sendCertificateEmail({
      to: enrollment.student.email,
      firstName: enrollment.student.firstName,
      courseTitle: enrollment.course.title,
      certificateId,
    });
    return ok(certificate, 201);
  }
  if (!head) throw notFound("Unknown certificate endpoint.");
  const certificate = await prisma.certificate.findUnique({ where: { id: head }, include: INCLUDE });
  if (!certificate) throw notFound("Certificate not found.");

  if (method === "GET" && second === "pdf") {
    const { user } = await requireSession();
    const own = user.id === certificate.studentId;
    if (!own) {
      await requirePermission("certificates.view");
      assertDivisionAccess(user, certificate.divisionId);
    }
    const bytes = await renderCertificatePdf({
      studentName: certificate.studentName, courseTitle: certificate.courseTitle,
      certificateId: certificate.certificateId, issueDate: certificate.issueDate,
      issuer: `${certificate.issuedBy.firstName} ${certificate.issuedBy.lastName}`,
    });
    return new Response(Buffer.from(bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${certificate.certificateId}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  }
  if (method === "GET" && path.length === 1) {
    const { user } = await requirePermission("certificates.view");
    assertDivisionAccess(user, certificate.divisionId);
    return ok(certificate);
  }
  if (method === "POST" && (second === "revoke" || second === "reinstate")) {
    const { user } = await requirePermission("certificates.revoke");
    assertDivisionAccess(user, certificate.divisionId);
    const input = await parseBody(req, z.object({ reason: z.string().min(3).max(2000) }));
    if (second === "revoke" && certificate.status === "REVOKED") throw conflict("This certificate is already revoked.");
    if (second === "reinstate" && certificate.status === "ACTIVE") throw conflict("This certificate is already active.");
    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.certificate.update({
        where: { id: certificate.id },
        data: second === "revoke"
          ? { status: "REVOKED", revokedAt: new Date(), revocationReason: input.reason }
          : { status: "ACTIVE", revokedAt: null, revocationReason: null },
        include: INCLUDE,
      });
      await tx.certificateEvent.create({
        data: { certificateId: certificate.id, action: second === "revoke" ? "REVOKED" : "REINSTATED", actorId: user.id, reason: input.reason },
      });
      await audit(tx, {
        actor: user, action: `certificate.${second}`, entityType: "Certificate", entityId: certificate.id,
        divisionId: certificate.divisionId, subjectUserId: certificate.studentId, before: { status: certificate.status }, after: { status: row.status, reason: input.reason }, request: req,
      });
      return row;
    });
    return ok(updated);
  }
  throw notFound("Unknown certificate endpoint.");
}

/** Public verification: confirms authenticity without exposing private academic records. */
export async function findCertificate(certificateId: string) {
  if (!/^ZA-\d{4}-[0-9A-Fa-f]{8}$/.test(certificateId)) return null;
  const certificate = await prisma.certificate.findUnique({
    where: { certificateId },
    select: { certificateId: true, studentName: true, courseTitle: true, issueDate: true, status: true, division: { select: { name: true } } },
  });
  if (!certificate) return null;
  return {
    certificateId: certificate.certificateId, studentName: certificate.studentName, courseTitle: certificate.courseTitle,
    issueDate: certificate.issueDate, status: certificate.status, division: certificate.division.name,
    valid: certificate.status === "ACTIVE",
  };
}

export async function verifyCertificate(certificateId: string) {
  const certificate = await findCertificate(certificateId);
  if (!certificate) throw notFound("Certificate not found.");
  return certificate;
}

function hex(value: string) {
  return rgb(parseInt(value.slice(1, 3), 16) / 255, parseInt(value.slice(3, 5), 16) / 255, parseInt(value.slice(5, 7), 16) / 255);
}

/** Reads the admin's certificate template; a malformed stored value falls back to the default. */
async function readCertificateTemplate() {
  try {
    const parsed = certificateTemplateSchema.safeParse(await readSetting("certificate_template"));
    return parsed.success ? parsed.data : DEFAULT_CERTIFICATE_TEMPLATE;
  } catch {
    return DEFAULT_CERTIFICATE_TEMPLATE;
  }
}

export async function renderCertificatePdf(input: { studentName: string; courseTitle: string; certificateId: string; issueDate: Date; issuer: string }) {
  const template = await readCertificateTemplate();
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([842, 595]); // A4 landscape
  const ink = rgb(0x17 / 255, 0x1b / 255, 0x29 / 255);
  const accent = hex(template.accent);
  const muted = rgb(0x66 / 255, 0x70 / 255, 0x85 / 255);
  const helv = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const serif = await pdf.embedFont(StandardFonts.TimesRoman);

  if (template.layout === "modern") {
    page.drawRectangle({ x: 0, y: 0, width: 842, height: 595, color: rgb(0xfa / 255, 0xf9 / 255, 0xf6 / 255) });
    page.drawRectangle({ x: 0, y: 0, width: 18, height: 595, color: accent });
    page.drawRectangle({ x: 18, y: 0, width: 5, height: 595, color: ink });
    page.drawRectangle({ x: 52, y: 500, width: 90, height: 3, color: accent });
  } else if (template.layout === "minimal") {
    page.drawRectangle({ x: 24, y: 24, width: 794, height: 547, borderColor: ink, borderWidth: 0.8 });
    page.drawRectangle({ x: 40, y: 460, width: 120, height: 2, color: accent });
  } else {
    page.drawRectangle({ x: 24, y: 24, width: 794, height: 547, borderColor: ink, borderWidth: 1.4 });
    page.drawRectangle({ x: 30, y: 30, width: 782, height: 535, borderColor: accent, borderWidth: 2 });
  }

  if (template.layout !== "modern") {
    page.drawText("Z", { x: 60, y: 505, size: 42, font: bold, color: accent });
    page.drawText("irah", { x: 88, y: 505, size: 42, font: bold, color: ink });
  } else {
    page.drawText("ZIRAH", { x: 56, y: 505, size: 42, font: bold, color: ink });
  }
  page.drawText("A C A D E M Y", { x: template.layout === "modern" ? 58 : 62, y: 484, size: 10, font: bold, color: template.layout === "modern" ? accent : ink });
  page.drawText(template.heading.toUpperCase(), { x: 150, y: 420, size: template.heading.length > 30 ? 22 : 28, font: serif, color: ink });
  page.drawRectangle({ x: 351, y: 400, width: 140, height: 3, color: accent });
  const center = (text: string, y: number, size: number, font: typeof helv, color = ink) => {
    const width = font.widthOfTextAtSize(text, size);
    page.drawText(text, { x: (842 - width) / 2, y, size, font, color });
  };
  center(template.presentation, 355, 12, helv, muted);
  center(input.studentName, 305, 30, bold);
  page.drawLine({ start: { x: 180, y: 292 }, end: { x: 662, y: 292 }, thickness: 0.8, color: ink });
  center(template.completion, 265, 11, helv, muted);
  center(input.courseTitle, 225, 20, bold);
  page.drawLine({ start: { x: 200, y: 212 }, end: { x: 642, y: 212 }, thickness: 0.8, color: ink });
  center(`Issued on: ${input.issueDate.toISOString().slice(0, 10)}`, 180, 11, helv, muted);
  page.drawLine({ start: { x: 80, y: 110 }, end: { x: 260, y: 110 }, thickness: 0.8, color: ink });
  page.drawText(input.issuer, { x: 80, y: 96, size: 10, font: helv, color: ink });
  page.drawText(template.signatureLabel, { x: 80, y: 82, size: 8, font: helv, color: muted });
  page.drawLine({ start: { x: 580, y: 110 }, end: { x: 762, y: 110 }, thickness: 0.8, color: ink });
  page.drawText(`Certificate ID: ${input.certificateId}`, { x: 580, y: 96, size: 10, font: helv, color: ink });
  page.drawText("Verify at /verify/" + input.certificateId, { x: 580, y: 82, size: 8, font: helv, color: muted });
  if (template.showSeal) {
    page.drawCircle({ x: 700, y: 455, size: 34, borderColor: accent, borderWidth: 1.6 });
    page.drawCircle({ x: 700, y: 455, size: 26, borderColor: accent, borderWidth: 0.7 });
    center("ZIRAH", 458, 9, bold, accent);
    page.drawText("VERIFIED", { x: 681, y: 442, size: 6, font: helv, color: accent });
  }
  center(template.footerNote.toUpperCase(), 52, 8, helv, muted);
  return pdf.save();
}
