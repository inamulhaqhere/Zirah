// Payment records: the read-only list and the staff review (verify / reject) of a recorded payment.
import { z } from "zod";
import type { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { forbidden, notFound, badRequest, conflict, parseBody } from "@/lib/api/handler";
import { divisionWhere, assertDivisionAccess, type SessionUser } from "@/lib/rbac/guard";
import { contains, omit, paging, type ListQuery } from "@/lib/api/request";
import { audit } from "@/lib/audit";
import type { paymentListShape } from "@/lib/validation/admin";
import { activatePaidEnrollment } from "./academic-admin";
import { NOTIFICATION_TYPES } from "./notifications";
import { sendPaymentReceivedEmail } from "@/lib/email/messages";

export const paymentReviewSchema = z.object({
  decision: z.enum(["VERIFY", "REJECT"]),
  reason: z.string().trim().max(1000).optional(),
});

export async function reviewPayment(req: NextRequest, paymentId: string, actor: SessionUser) {
  const input = await parseBody(req, paymentReviewSchema);
  const payment = await prisma.paymentRecord.findUnique({
    where: { id: paymentId },
    include: {
      enrollment: {
        select: {
          id: true, divisionId: true, status: true,
          course: { select: { title: true } },
        },
      },
      student: { select: { email: true, firstName: true } },
    },
  });
  if (!payment) throw notFound("Payment not found.");
  assertDivisionAccess(actor, payment.enrollment.divisionId);
  if (payment.status === "VERIFIED") throw conflict("This payment is already verified.");
  if (payment.enrollment.status === "WITHDRAWN" || payment.enrollment.status === "REJECTED") throw conflict("This enrollment is closed; its payments cannot be reviewed.");
  if (input.decision === "REJECT" && !input.reason) throw badRequest("A reason is required when a payment is rejected.");

  const now = new Date();
  const updated = await prisma.$transaction(async (tx) => {
    if (input.decision === "VERIFY") {
      const record = await tx.paymentRecord.update({
        where: { id: payment.id },
        data: { status: "VERIFIED", verifiedAt: now, notes: input.reason ? input.reason : payment.notes },
      });
      await activatePaidEnrollment(tx, payment.enrollmentId);
      await audit(tx, {
        actor, action: "payment.verify", entityType: "PaymentRecord", entityId: payment.id,
        divisionId: payment.enrollment.divisionId, subjectUserId: payment.studentId,
        before: { status: payment.status }, after: { status: "VERIFIED", amount: Number(payment.amount), provider: payment.provider }, request: req,
      });
      return record;
    }
    const record = await tx.paymentRecord.update({
      where: { id: payment.id },
      data: { status: "FAILED", notes: [payment.notes, `Rejected: ${input.reason}`].filter(Boolean).join("\n") },
    });
    await tx.enrollment.update({ where: { id: payment.enrollmentId }, data: { paymentStatus: "AWAITING_PAYMENT" } });
    await tx.notification.create({
      data: {
        userId: payment.studentId,
        type: NOTIFICATION_TYPES.payment,
        title: "Payment rejected",
        body: `Your payment was not accepted. Reason: ${input.reason} You can submit another receipt from the payments page.`,
        href: "/portal/student/payments",
      },
    });
    await audit(tx, {
      actor, action: "payment.reject", entityType: "PaymentRecord", entityId: payment.id,
      divisionId: payment.enrollment.divisionId, subjectUserId: payment.studentId,
      before: { status: payment.status }, after: { status: "FAILED", reason: input.reason }, request: req,
    });
    return record;
  });
  if (input.decision === "VERIFY") {
    await sendPaymentReceivedEmail({
      to: payment.student.email,
      firstName: payment.student.firstName,
      courseTitle: payment.enrollment.course.title,
      amount: `${payment.currency} ${Number(payment.amount).toFixed(2)}`,
    });
  }
  return { ...omit(updated, ["studentId", "recordedById"]), amount: Number(updated.amount) };
}

export async function listPayments(actor: SessionUser, q: ListQuery<typeof paymentListShape>) {
  if (q.divisionId && actor.roleKey !== "SUPER_ADMIN" && !actor.divisionIds.includes(q.divisionId)) throw forbidden("This division is outside your scope.");
  // Payments are scoped through the enrollment's division.
  const enrollment: Prisma.EnrollmentWhereInput = q.divisionId ? { divisionId: q.divisionId } : divisionWhere(actor);
  const where: Prisma.PaymentRecordWhereInput = {
    enrollment,
    ...(q.status ? { status: q.status } : {}),
    ...(contains(q.q) ? { OR: [{ providerReference: contains(q.q) }, { notes: contains(q.q) }, { student: { email: contains(q.q) } }, { student: { firstName: contains(q.q) } }, { student: { lastName: contains(q.q) } }] } : {}),
  };
  const { skip, take, page, pageSize } = paging(q);
  const dir = q.dir ?? "desc";
  const orderBy: Prisma.PaymentRecordOrderByWithRelationInput =
    q.sort === "amount"
      ? { amount: dir }
      : q.sort === "student"
        ? { student: { firstName: dir } }
        : q.sort === "status"
          ? { status: dir }
          : { createdAt: dir };
  const [rows, total] = await Promise.all([
    prisma.paymentRecord.findMany({
      where,
      include: {
        student: { select: { id: true, firstName: true, lastName: true, email: true } },
        recordedBy: { select: { id: true, firstName: true, lastName: true } },
        enrollment: { include: { course: { select: { id: true, code: true, title: true } }, division: { select: { id: true, code: true, name: true } } } },
      },
      orderBy,
      skip,
      take,
    }),
    prisma.paymentRecord.count({ where }),
  ]);
  const data = rows.map((p) => ({
    ...omit(p, ["studentId", "recordedById", "student", "recordedBy", "enrollment"]),
    amount: Number(p.amount),
    student: p.student,
    enrollment: { id: p.enrollment.id, status: p.enrollment.status, course: p.enrollment.course, division: p.enrollment.division },
    recordedBy: p.recordedBy,
  }));
  return { data, total, page, pageSize };
}
